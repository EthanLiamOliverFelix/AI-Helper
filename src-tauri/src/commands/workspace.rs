use chrono::{Datelike, Local, TimeZone};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Mutex, OnceLock};
use tauri::AppHandle;
use tokio::io::AsyncWriteExt;
use tokio::process::Command;
use tokio::task::JoinSet;
use tokio::time::{timeout, Duration};

use super::data_center;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainInfo {
    id: String,
    label: String,
    available: bool,
    version: String,
    purpose: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DraftFileInfo {
    platform: String,
    problem_id: String,
    title: Option<String>,
    language: String,
    path: String,
    created_at: u64,
    unbound: bool,
    statement_markdown: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CodeSnapshot {
    id: String,
    name: String,
    created_at: u64,
    code: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CodeBranch {
    name: String,
    snapshots: Vec<CodeSnapshot>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CodeHistory {
    active_branch: String,
    branches: Vec<CodeBranch>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeHistoryCheckout {
    history: CodeHistory,
    code: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceEntry {
    name: String,
    path: String,
    is_directory: bool,
    language: Option<String>,
    draft: Option<DraftFileInfo>,
    children: Vec<WorkspaceEntry>,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
struct DraftMetadata {
    title: String,
    created_at: u64,
    platform: String,
    problem_id: String,
    file_stem: String,
    statement_markdown: String,
}

static DRAFT_DIRECTORY_CACHE: OnceLock<Mutex<HashMap<String, (PathBuf, String)>>> = OnceLock::new();

fn draft_cache() -> &'static Mutex<HashMap<String, (PathBuf, String)>> {
    DRAFT_DIRECTORY_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn draft_cache_key(root: &Path, platform: &str, problem_id: &str) -> String {
    format!("{}\0{}\0{}", root.to_string_lossy(), platform, problem_id)
}

fn unix_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn unix_now_millis() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

fn new_code_history() -> CodeHistory {
    CodeHistory {
        active_branch: "main".into(),
        branches: vec![CodeBranch {
            name: "main".into(),
            snapshots: Vec::new(),
        }],
    }
}

fn validate_history_label(value: &str, kind: &str) -> Result<String, String> {
    let value = value.trim();
    if value.is_empty() {
        return Err(format!("{}不能为空", kind));
    }
    if value.chars().count() > 80 || value.chars().any(char::is_control) {
        return Err(format!("{}不能超过 80 个字符或包含控制字符", kind));
    }
    Ok(value.to_string())
}

fn code_history_path(
    app: &AppHandle,
    platform: &str,
    problem_id: &str,
    language: &str,
) -> Result<PathBuf, String> {
    if !matches!(
        platform,
        "local" | "codeforces" | "luogu" | "atcoder" | "qoj"
    ) {
        return Err("不支持当前题目来源的版本管理".into());
    }
    if !matches!(language, "cpp" | "python" | "java") {
        return Err("不支持当前代码语言的版本管理".into());
    }
    let problem_id = problem_id.trim();
    if problem_id.is_empty() || problem_id.chars().count() > 240 {
        return Err("题目标识无效".into());
    }
    // 使用固定 FNV-1a，避免题目标识含 Windows 特殊字符，也保证重启后路径稳定。
    let identity = format!("{}\0{}\0{}", platform, problem_id, language);
    let hash = identity
        .as_bytes()
        .iter()
        .fold(0xcbf29ce484222325u64, |hash, byte| {
            (hash ^ u64::from(*byte)).wrapping_mul(0x100000001b3)
        });
    Ok(data_center::root(app)?
        .join("code-history")
        .join(format!("{:016x}.json", hash)))
}

fn read_code_history(path: &Path) -> Result<CodeHistory, String> {
    if !path.exists() {
        return Ok(new_code_history());
    }
    let content =
        std::fs::read_to_string(path).map_err(|e| format!("读取代码版本库失败: {}", e))?;
    let mut history: CodeHistory =
        serde_json::from_str(&content).map_err(|e| format!("代码版本库格式损坏: {}", e))?;
    if history.branches.is_empty() {
        history = new_code_history();
    }
    if !history
        .branches
        .iter()
        .any(|branch| branch.name == history.active_branch)
    {
        history.active_branch = history.branches[0].name.clone();
    }
    Ok(history)
}

fn write_code_history(path: &Path, history: &CodeHistory) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("创建代码版本库失败: {}", e))?;
    }
    let content =
        serde_json::to_vec_pretty(history).map_err(|e| format!("序列化代码版本库失败: {}", e))?;
    std::fs::write(path, content).map_err(|e| format!("保存代码版本库失败: {}", e))
}

fn snapshot_id(history: &CodeHistory) -> String {
    let count: usize = history
        .branches
        .iter()
        .map(|branch| branch.snapshots.len())
        .sum();
    format!("v{}_{}", unix_now_millis(), count + 1)
}

fn commit_code_history(history: &mut CodeHistory, name: &str, code: String) -> Result<(), String> {
    let name = validate_history_label(name, "版本名称")?;
    let id = snapshot_id(history);
    let branch = history
        .branches
        .iter_mut()
        .find(|branch| branch.name == history.active_branch)
        .ok_or_else(|| "当前分支不存在".to_string())?;
    branch.snapshots.push(CodeSnapshot {
        id,
        name,
        created_at: unix_now(),
        code,
    });
    Ok(())
}

fn create_code_history_branch(
    history: &mut CodeHistory,
    name: &str,
    code: String,
) -> Result<(), String> {
    let name = validate_history_label(name, "分支名称")?;
    if history.branches.iter().any(|branch| branch.name == name) {
        return Err("同名分支已经存在".into());
    }
    let active_is_empty = history
        .branches
        .iter()
        .find(|branch| branch.name == history.active_branch)
        .map(|branch| branch.snapshots.is_empty())
        .unwrap_or(false);
    if active_is_empty {
        commit_code_history(history, "建立版本库", code.clone())?;
    }
    let id = snapshot_id(history);
    history.branches.push(CodeBranch {
        name: name.clone(),
        snapshots: vec![CodeSnapshot {
            id,
            name: format!("创建分支 {}", name),
            created_at: unix_now(),
            code,
        }],
    });
    history.active_branch = name;
    Ok(())
}

fn remove_code_history_snapshot(
    history: &mut CodeHistory,
    branch_name: &str,
    snapshot_id: &str,
) -> Result<(), String> {
    let branch = history
        .branches
        .iter_mut()
        .find(|branch| branch.name == branch_name)
        .ok_or_else(|| "找不到代码分支".to_string())?;
    let before = branch.snapshots.len();
    branch
        .snapshots
        .retain(|snapshot| snapshot.id != snapshot_id);
    if branch.snapshots.len() == before {
        return Err("找不到要删除的代码版本".into());
    }
    Ok(())
}

fn remove_code_history_branch(history: &mut CodeHistory, branch_name: &str) -> Result<(), String> {
    if branch_name == history.active_branch {
        return Err("请先切换到其他分支，再删除当前分支".into());
    }
    if history.branches.len() <= 1 {
        return Err("版本库至少需要保留一个分支".into());
    }
    let before = history.branches.len();
    history.branches.retain(|branch| branch.name != branch_name);
    if history.branches.len() == before {
        return Err("找不到要删除的代码分支".into());
    }
    Ok(())
}

fn history_file(
    app: &AppHandle,
    platform: &str,
    problem_id: &str,
    language: &str,
) -> Result<(PathBuf, CodeHistory), String> {
    let path = code_history_path(app, platform, problem_id, language)?;
    let history = read_code_history(&path)?;
    Ok((path, history))
}

#[tauri::command]
pub fn load_code_history(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
) -> Result<CodeHistory, String> {
    let (_, history) = history_file(&app, &platform, &problem_id, &language)?;
    Ok(history)
}

#[tauri::command]
pub fn create_code_snapshot(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    name: String,
    code: String,
) -> Result<CodeHistory, String> {
    let (path, mut history) = history_file(&app, &platform, &problem_id, &language)?;
    commit_code_history(&mut history, &name, code)?;
    write_code_history(&path, &history)?;
    Ok(history)
}

#[tauri::command]
pub fn create_code_branch(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    name: String,
    code: String,
) -> Result<CodeHistory, String> {
    let (path, mut history) = history_file(&app, &platform, &problem_id, &language)?;
    create_code_history_branch(&mut history, &name, code)?;
    write_code_history(&path, &history)?;
    Ok(history)
}

#[tauri::command]
pub fn switch_code_branch(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    branch_name: String,
) -> Result<CodeHistoryCheckout, String> {
    let (path, mut history) = history_file(&app, &platform, &problem_id, &language)?;
    let branch_name = validate_history_label(&branch_name, "分支名称")?;
    let code = history
        .branches
        .iter()
        .find(|branch| branch.name == branch_name)
        .and_then(|branch| branch.snapshots.last())
        .map(|snapshot| snapshot.code.clone())
        .ok_or_else(|| "目标分支还没有可载入的版本".to_string())?;
    history.active_branch = branch_name;
    write_code_history(&path, &history)?;
    Ok(CodeHistoryCheckout { history, code })
}

#[tauri::command]
pub fn restore_code_snapshot(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    branch_name: String,
    snapshot_id: String,
) -> Result<String, String> {
    let (_, history) = history_file(&app, &platform, &problem_id, &language)?;
    history
        .branches
        .iter()
        .find(|branch| branch.name == branch_name)
        .and_then(|branch| {
            branch
                .snapshots
                .iter()
                .find(|snapshot| snapshot.id == snapshot_id)
        })
        .map(|snapshot| snapshot.code.clone())
        .ok_or_else(|| "找不到要回退的代码版本".to_string())
}

#[tauri::command]
pub fn delete_code_snapshot(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    branch_name: String,
    snapshot_id: String,
) -> Result<CodeHistory, String> {
    let (path, mut history) = history_file(&app, &platform, &problem_id, &language)?;
    remove_code_history_snapshot(&mut history, &branch_name, &snapshot_id)?;
    write_code_history(&path, &history)?;
    Ok(history)
}

#[tauri::command]
pub fn delete_code_branch(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
    branch_name: String,
) -> Result<CodeHistory, String> {
    let (path, mut history) = history_file(&app, &platform, &problem_id, &language)?;
    remove_code_history_branch(&mut history, &branch_name)?;
    write_code_history(&path, &history)?;
    Ok(history)
}

fn workspace_root(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_center::root(app)?.join("projects"))
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceRoot {
    pub path: String,
    pub name: String,
    pub builtin: bool,
}

fn external_roots_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_center::root(app)?.join(".workspace-roots.json"))
}

fn external_roots(app: &AppHandle) -> Result<Vec<String>, String> {
    let path = external_roots_file(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    serde_json::from_slice(&std::fs::read(path).map_err(|e| e.to_string())?)
        .map_err(|e| format!("工作区配置读取失败: {}", e))
}

fn root_for_path(app: &AppHandle, path: Option<&str>) -> Result<PathBuf, String> {
    let builtin = workspace_root(app)?;
    let Some(path) = path.filter(|p| !p.trim().is_empty()) else {
        return Ok(builtin);
    };
    let target = std::fs::canonicalize(path).map_err(|e| format!("无法访问文件: {}", e))?;
    // Check the built-in root first. External roots must never grant access to
    // the app's private data, even when a parent folder was registered.
    if let Ok(root) = std::fs::canonicalize(&builtin) {
        if target.starts_with(&root) {
            let mut registered: Vec<_> = external_roots(app)?.iter().filter_map(|path| std::fs::canonicalize(path).ok()).filter(|candidate| candidate.starts_with(&root) && target.starts_with(candidate)).collect();
            registered.sort_by_key(|candidate| std::cmp::Reverse(candidate.components().count()));
            return Ok(data_center::portable_path(registered.first().unwrap_or(&root)));
        }
    }
    let private = std::fs::canonicalize(data_center::root(app)?).map_err(|e| e.to_string())?;
    if target.starts_with(&private) {
        return Err("软件内部数据不属于工作区".into());
    }
    let mut roots: Vec<_> = external_roots(app)?
        .into_iter()
        .filter_map(|path| std::fs::canonicalize(path).ok())
        .collect();
    roots.sort_by_key(|root| std::cmp::Reverse(root.components().count()));
    for root in roots {
        if private.starts_with(&root) {
            continue;
        }
        if target.starts_with(&root) {
            let mut registered: Vec<_> = external_roots(app)?.iter().filter_map(|path| std::fs::canonicalize(path).ok()).filter(|candidate| candidate.starts_with(&root) && target.starts_with(candidate)).collect();
            registered.sort_by_key(|candidate| std::cmp::Reverse(candidate.components().count()));
            return Ok(data_center::portable_path(registered.first().unwrap_or(&root)));
        }
    }
    Err("该路径不在已打开的工作区内".into())
}

pub(crate) fn terminal_directory(app: &AppHandle, path: Option<&str>) -> Result<PathBuf, String> {
    let root = root_for_path(app, path)?;
    std::fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    let target = match path.filter(|path| !path.is_empty()) {
        Some(path) => canonical_workspace_target(&root, Path::new(path))?,
        None => root,
    };
    let directory = if target.is_dir() { target } else {
        target.parent().ok_or("代码文件没有父目录")?.to_path_buf()
    };
    Ok(data_center::portable_path(&directory))
}

#[tauri::command]
pub async fn list_workspace_roots(app: AppHandle) -> Result<Vec<WorkspaceRoot>, String> {
    let builtin = workspace_root(&app)?;
    std::fs::create_dir_all(&builtin).map_err(|e| e.to_string())?;
    let mut roots = vec![WorkspaceRoot {
        path: builtin.to_string_lossy().into_owned(),
        name: "默认工作区".into(),
        builtin: true,
    }];
    roots.extend(external_roots(&app)?.into_iter().map(|path| {
        WorkspaceRoot {
            name: Path::new(&path)
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            path,
            builtin: false,
        }
    }));
    Ok(roots)
}

fn ensure_plan_workspace(root: &Path, plan_id: &str, name: &str) -> Result<PathBuf, String> {
    if !plan_id.starts_with("user-plan:") { return Err("学习计划标识无效".into()); }
    let name = validate_child_name(name)?;
    let parent = root.join("学习计划工作区");
    std::fs::create_dir_all(&parent).map_err(|e| e.to_string())?;
    let parent = canonical_workspace_parent(root, parent.to_str())?;
    let folder = parent.join(name);
    let marker = folder.join(".learning-plan-id");
    if folder.exists() {
        let existing = canonical_workspace_parent(root, folder.to_str())?;
        if !existing.join(".learning-plan-id").exists() { std::fs::write(existing.join(".learning-plan-id"),plan_id).map_err(|e|e.to_string())?; }
        return Ok(existing);
    }
    std::fs::create_dir(&folder).map_err(|e| e.to_string())?;
    std::fs::write(&marker, plan_id).map_err(|e| e.to_string())?;
    canonical_workspace_parent(root, folder.to_str())
}

#[tauri::command]
pub async fn create_learning_plan_workspace(app: AppHandle, plan_id: String, name: String) -> Result<String, String> {
    let root = PathBuf::from(workspace_root_path(app.clone()).await?);
    if !plan_id.starts_with("user-plan:") { return Err("学习计划标识无效".into()); }
    let name = validate_child_name(&name)?;
    let mut roots = external_roots(&app)?;
    let existing = matching_workspace(&roots,&name);
    let folder = if let Some(existing)=existing {
        if !existing.join(".learning-plan-id").exists() { std::fs::write(existing.join(".learning-plan-id"),&plan_id).map_err(|e|e.to_string())?; }
        existing
    } else if root.join(&name).is_dir() {
        let existing=canonical_workspace_parent(&root,root.join(&name).to_str())?;
        if !existing.join(".learning-plan-id").exists() {std::fs::write(existing.join(".learning-plan-id"),&plan_id).map_err(|e|e.to_string())?;}
        existing
    } else {ensure_plan_workspace(&root, &plan_id, &name)?};
    let path = data_center::portable_path(&folder).to_string_lossy().into_owned();
    if !roots.contains(&path) {
        roots.push(path.clone());
        std::fs::write(external_roots_file(&app)?, serde_json::to_vec(&roots).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    }
    Ok(path)
}

fn matching_workspace(roots:&[String],name:&str)->Option<PathBuf>{
    roots.iter().map(PathBuf::from).find(|path|path.is_dir()&&path.file_name().is_some_and(|value|value.to_string_lossy().eq_ignore_ascii_case(name)))
        .and_then(|path|std::fs::canonicalize(path).ok())
}

#[tauri::command]
pub async fn add_workspace_root(app: AppHandle) -> Result<Option<String>, String> {
    let chosen = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("添加工作区文件夹（直接使用原文件，不复制）")
            .pick_folder()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(path) = chosen else {
        return Ok(None);
    };
    let path = std::fs::canonicalize(path).map_err(|e| e.to_string())?;
    let private = std::fs::canonicalize(data_center::root(&app)?).map_err(|e| e.to_string())?;
    if path.starts_with(&private) || private.starts_with(&path) {
        return Err("请添加独立的项目目录，不能添加软件数据目录或包含它的上级目录".into());
    }
    let mut roots = external_roots(&app)?;
    let value = data_center::portable_path(&path)
        .to_string_lossy()
        .into_owned();
    if !roots.contains(&value) {
        roots.push(value.clone());
        std::fs::write(
            external_roots_file(&app)?,
            serde_json::to_vec(&roots).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(Some(value))
}

#[tauri::command]
pub async fn remove_workspace_root(app: AppHandle, path: String) -> Result<(), String> {
    let mut roots = external_roots(&app)?;
    roots.retain(|root| root != &path);
    std::fs::write(
        external_roots_file(&app)?,
        serde_json::to_vec(&roots).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())
}

fn validate_child_name(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        return Err("名称不能为空".into());
    }
    if trimmed != safe_segment(trimmed) {
        return Err("名称不能包含 \\ / : * ? \" < > | 或控制字符，也不能以空格或句点结尾".into());
    }
    Ok(trimmed.to_string())
}

fn canonical_workspace_target(root: &Path, target: &Path) -> Result<PathBuf, String> {
    let root = std::fs::canonicalize(root).map_err(|e| format!("无法访问代码目录: {}", e))?;
    let target =
        std::fs::canonicalize(target).map_err(|e| format!("目标不存在或无法访问: {}", e))?;
    if target == root || !target.starts_with(&root) {
        return Err("仅允许操作资源管理器代码目录内的项目".into());
    }
    Ok(data_center::portable_path(&target))
}

fn canonical_workspace_parent(root: &Path, parent: Option<&str>) -> Result<PathBuf, String> {
    let root = std::fs::canonicalize(root).map_err(|e| format!("无法访问代码目录: {}", e))?;
    let parent = match parent {
        Some(value) if !value.trim().is_empty() => {
            std::fs::canonicalize(value).map_err(|e| format!("父文件夹不存在: {}", e))?
        }
        _ => root.clone(),
    };
    if !parent.starts_with(&root) || !parent.is_dir() {
        return Err("新项目只能建立在资源管理器代码目录内".into());
    }
    Ok(data_center::portable_path(&parent))
}

fn read_draft_metadata(directory: &Path) -> Option<DraftMetadata> {
    let content = std::fs::read_to_string(directory.join(".acm-meta.json")).ok()?;
    serde_json::from_str(&content).ok()
}

fn source_metadata_path(source: &Path) -> PathBuf {
    let name = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("source");
    source.with_file_name(format!(".{}.acm-meta.json", name))
}

fn read_source_metadata(source: &Path) -> Option<DraftMetadata> {
    std::fs::read_to_string(source_metadata_path(source))
        .ok()
        .and_then(|content| serde_json::from_str(&content).ok())
        .or_else(|| source.parent().and_then(read_draft_metadata))
}

fn write_source_metadata(source: &Path, metadata: &DraftMetadata) -> Result<(), String> {
    let json =
        serde_json::to_vec_pretty(metadata).map_err(|e| format!("序列化草稿元数据失败: {}", e))?;
    std::fs::write(source_metadata_path(source), json)
        .map_err(|e| format!("保存草稿元数据失败: {}", e))
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct LearningProfile {
    solved_problems: Vec<String>,
    learning_skills: Vec<String>,
    mastered_skills: Vec<String>,
    skipped_skills: Vec<String>,
    updated_at: u64,
    skill_evidence: HashMap<String, Vec<String>>,
    skill_plans: HashMap<String, SkillLearningPlan>,
    skill_plan_pages: HashMap<String, Vec<SkillLearningPlan>>,
    skill_last_practiced_at: HashMap<String, u64>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
struct SkillLearningPlan {
    skill_id: String,
    generated_at: u64,
    problems: Vec<SkillPlanProblem>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
struct SkillPlanProblem {
    platform: String,
    id: String,
    title: String,
    url: String,
    rating: Option<u32>,
    reason: String,
}

fn safe_segment(value: &str) -> String {
    let sanitized: String = value
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                c
            }
        })
        .take(80)
        .collect();
    let trimmed = sanitized.trim_matches(|c| c == ' ' || c == '.');
    if trimmed.is_empty() {
        "untitled".into()
    } else {
        trimmed.into()
    }
}

fn extension(language: &str) -> Result<&'static str, String> {
    match language {
        "cpp" => Ok("cpp"),
        "python" => Ok("py"),
        "java" => Ok("java"),
        _ => Err(format!("不支持的语言: {}", language)),
    }
}

fn source_language(path: &Path) -> Option<&'static str> {
    match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "cpp" => Some("cpp"),
        "py" => Some("python"),
        "java" => Some("java"),
        _ => None,
    }
}

fn dated_draft_directory(
    root: &Path,
    created_at: u64,
    _platform: &str,
    problem_id: &str,
    title: &str,
) -> (PathBuf, String) {
    let date = Local
        .timestamp_opt(created_at as i64, 0)
        .single()
        .unwrap_or_else(Local::now);
    let file_stem = safe_segment(&format!("{} {}", problem_id, title));
    let directory = root
        .join(format!("{:04}", date.year()))
        .join(format!("{:02}", date.month()))
        .join(format!("{:02}", date.day()));
    (directory, file_stem)
}

fn find_metadata_directory(
    directory: &Path,
    platform: &str,
    problem_id: &str,
) -> Option<(PathBuf, DraftMetadata)> {
    for entry in std::fs::read_dir(directory).ok()?.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if let Some(found) = find_metadata_directory(&path, platform, problem_id) {
                return Some(found);
            }
        } else if source_language(&path).is_some() {
            if let Some(metadata) = read_source_metadata(&path) {
                if metadata.platform == platform && metadata.problem_id == problem_id {
                    return Some((directory.to_path_buf(), metadata));
                }
            }
        }
    }
    None
}

fn migrate_legacy_directory(
    root: &Path,
    legacy: &Path,
    platform: &str,
    problem_id: &str,
    title: &str,
) -> Result<(PathBuf, DraftMetadata), String> {
    let existing = read_draft_metadata(legacy).unwrap_or_default();
    let created_at = if existing.created_at > 0 {
        existing.created_at
    } else {
        std::fs::metadata(legacy)
            .ok()
            .and_then(|item| item.created().or_else(|_| item.modified()).ok())
            .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|duration| duration.as_secs())
            .unwrap_or_else(unix_now)
    };
    let resolved_title = if title.trim().is_empty() {
        existing.title
    } else {
        title.trim().to_string()
    };
    let (directory, file_stem) =
        dated_draft_directory(root, created_at, platform, problem_id, &resolved_title);
    std::fs::create_dir_all(&directory).map_err(|e| format!("迁移草稿目录失败: {}", e))?;
    let metadata = DraftMetadata {
        title: resolved_title,
        created_at,
        platform: platform.to_string(),
        problem_id: problem_id.to_string(),
        file_stem: file_stem.clone(),
        statement_markdown: existing.statement_markdown,
    };
    for (language, ext) in [("cpp", "cpp"), ("python", "py"), ("java", "java")] {
        let source = legacy.join(format!("main.{}", extension(language)?));
        let target = directory.join(format!("{}.{}", file_stem, ext));
        if source.exists() && !target.exists() {
            std::fs::rename(&source, &target)
                .or_else(|_| {
                    std::fs::copy(&source, &target)?;
                    std::fs::remove_file(&source)
                })
                .map_err(|e| format!("迁移旧草稿失败: {}", e))?;
            write_source_metadata(&target, &metadata)?;
        }
    }
    let _ = std::fs::remove_file(legacy.join(".acm-meta.json"));
    let _ = std::fs::remove_dir(legacy);
    if let Some(parent) = legacy.parent() {
        let _ = std::fs::remove_dir(parent);
    }
    Ok((directory, metadata))
}

fn resolve_draft_path_in_root(
    root: &Path,
    platform: &str,
    problem_id: &str,
    problem_title: Option<&str>,
    language: &str,
) -> Result<PathBuf, String> {
    let cache_key = draft_cache_key(root, platform, problem_id);
    if let Some((directory, stem)) = draft_cache()
        .lock()
        .ok()
        .and_then(|cache| cache.get(&cache_key).cloned())
    {
        if directory.exists() || problem_title.is_some() {
            return Ok(directory.join(format!("{}.{}", stem, extension(language)?)));
        }
        if let Ok(mut cache) = draft_cache().lock() {
            cache.remove(&cache_key);
        }
    }
    if let Some((directory, metadata)) = find_metadata_directory(root, platform, problem_id) {
        let stem = if metadata.file_stem.is_empty() {
            "main".to_string()
        } else {
            metadata.file_stem
        };
        if let Ok(mut cache) = draft_cache().lock() {
            cache.insert(cache_key, (directory.clone(), stem.clone()));
        }
        return Ok(directory.join(format!("{}.{}", stem, extension(language)?)));
    }
    let legacy = root
        .join(safe_segment(platform))
        .join(safe_segment(problem_id));
    if legacy.exists() {
        if let Some(title) = problem_title {
            let (directory, metadata) =
                migrate_legacy_directory(root, &legacy, platform, problem_id, title)?;
            if let Ok(mut cache) = draft_cache().lock() {
                cache.insert(cache_key, (directory.clone(), metadata.file_stem.clone()));
            }
            return Ok(directory.join(format!("{}.{}", metadata.file_stem, extension(language)?)));
        }
        return Ok(legacy.join(format!("main.{}", extension(language)?)));
    }
    if let Some(title) = problem_title {
        let (directory, file_stem) =
            dated_draft_directory(root, unix_now(), platform, problem_id, title);
        if let Ok(mut cache) = draft_cache().lock() {
            cache.insert(cache_key, (directory.clone(), file_stem.clone()));
        }
        return Ok(directory.join(format!("{}.{}", file_stem, extension(language)?)));
    }
    Ok(legacy.join(format!("main.{}", extension(language)?)))
}

fn draft_path(
    app: &AppHandle,
    platform: &str,
    problem_id: &str,
    problem_title: Option<&str>,
    language: &str,
) -> Result<PathBuf, String> {
    let root = workspace_root(app)?;
    resolve_draft_path_in_root(&root, platform, problem_id, problem_title, language)
}

#[tauri::command]
pub async fn load_draft(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
) -> Result<String, String> {
    let path = draft_path(&app, &platform, &problem_id, None, &language)?;
    match tokio::fs::read_to_string(path).await {
        Ok(code) => Ok(code),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(e) => Err(format!("读取草稿失败: {}", e)),
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedProblemDraft {
    path: String,
    code: String,
}

fn find_bound_code(
    directory: &Path,
    platform: &str,
    problem_id: &str,
    language: &str,
    remaining: &mut usize,
) -> Option<PathBuf> {
    let mut entries: Vec<_> = std::fs::read_dir(directory).ok()?.flatten().collect();
    entries.sort_by_key(|entry| entry.file_name());
    for entry in entries {
        if *remaining == 0 {
            return None;
        }
        *remaining -= 1;
        let path = entry.path();
        let kind = entry.file_type().ok()?;
        if kind.is_symlink() {
            continue;
        }
        if kind.is_dir() {
            let name = entry.file_name();
            if name.to_string_lossy().starts_with('.')
                || matches!(
                    name.to_str(),
                    Some("node_modules" | "target" | "__pycache__")
                )
            {
                continue;
            }
            if let Some(found) = find_bound_code(&path, platform, problem_id, language, remaining) {
                return Some(found);
            }
        } else if source_language(&path) == Some(language) {
            if let Some(info) = draft_info_for_path(&path) {
                if info.platform == platform && info.problem_id == problem_id {
                    return Some(path);
                }
            }
        }
    }
    None
}

fn existing_problem_draft(
    app: &AppHandle,
    platform: &str,
    problem_id: &str,
    language: &str,
) -> Result<Option<PathBuf>, String> {
    extension(language)?;
    let mut roots = vec![workspace_root(app)?];
    roots.extend(external_roots(app)?.into_iter().map(PathBuf::from));
    for root in roots {
        if let Some(path) = find_bound_code(&root, platform, problem_id, language, &mut 100_000) {
            // Revalidate external roots and resolved file paths before opening.
            let allowed = root_for_path(app, path.to_str())?;
            return canonical_workspace_target(&allowed, &path).map(Some);
        }
    }
    Ok(None)
}

#[tauri::command]
pub async fn load_problem_draft(
    app: AppHandle,
    platform: String,
    problem_id: String,
    language: String,
) -> Result<Option<LoadedProblemDraft>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = existing_problem_draft(&app, &platform, &problem_id, &language)? else {
            return Ok(None);
        };
        let code =
            std::fs::read_to_string(&path).map_err(|e| format!("读取已有代码失败: {}", e))?;
        Ok(Some(LoadedProblemDraft {
            path: path.to_string_lossy().into_owned(),
            code,
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_draft(
    app: AppHandle,
    platform: String,
    problem_id: String,
    problem_title: Option<String>,
    language: String,
    code: String,
) -> Result<String, String> {
    let existing = existing_problem_draft(&app, &platform, &problem_id, &language)?;
    let path = if let Some(path) = existing {
        path
    } else {
        let preferred = draft_path(
            &app,
            &platform,
            &problem_id,
            problem_title.as_deref(),
            &language,
        )?;
        // Never replace an unrelated file merely because its name matches.
        if preferred.exists() {
            available_copy_target(preferred.parent().ok_or("草稿路径没有父目录")?, &preferred)
        } else {
            preferred
        }
    };
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("创建草稿目录失败: {}", e))?;
    }
    tokio::fs::write(&path, code)
        .await
        .map_err(|e| format!("保存草稿失败: {}", e))?;
    {
        let existing = read_source_metadata(&path).unwrap_or_default();
        let metadata = DraftMetadata {
            title: problem_title
                .map(|value| value.trim().to_string())
                .filter(|value| !value.is_empty())
                .unwrap_or(existing.title),
            created_at: if existing.created_at > 0 {
                existing.created_at
            } else {
                unix_now()
            },
            platform: platform.clone(),
            problem_id: problem_id.clone(),
            file_stem: path
                .file_stem()
                .and_then(|value| value.to_str())
                .unwrap_or("main")
                .to_string(),
            statement_markdown: existing.statement_markdown,
        };
        write_source_metadata(&path, &metadata)?;
    }
    Ok(path.to_string_lossy().into_owned())
}

fn collect_drafts(_root: &Path, directory: &Path, files: &mut Vec<DraftFileInfo>) {
    let Ok(entries) = std::fs::read_dir(directory) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_drafts(_root, &path, files);
            continue;
        }
        if let Some(draft) = draft_info_for_path(&path) {
            files.push(draft);
        }
    }
}

#[tauri::command]
pub async fn list_drafts(app: AppHandle) -> Result<Vec<DraftFileInfo>, String> {
    let root = workspace_root(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::create_dir_all(&root).map_err(|e| format!("创建代码目录失败: {}", e))?;
        flatten_workspace_layout(&root)?;
        let mut files = Vec::new();
        collect_drafts(&root, &root, &mut files);
        files.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        Ok::<_, String>(files)
    })
    .await
    .map_err(|e| format!("扫描本地代码失败: {}", e))?
}

#[tauri::command]
pub async fn create_empty_draft(
    app: AppHandle,
    name: String,
    language: String,
) -> Result<DraftFileInfo, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("请输入文件名称".into());
    }
    let now = unix_now();
    let base_id = format!("{}_{}", unix_now_millis(), safe_segment(trimmed));
    let mut suffix = 0u32;
    let (problem_id, path) = loop {
        let candidate = if suffix == 0 {
            base_id.clone()
        } else {
            format!("{}_{}", base_id, suffix)
        };
        let candidate_path = draft_path(&app, "local", &candidate, Some(trimmed), &language)?;
        if !candidate_path.exists() {
            break (candidate, candidate_path);
        }
        suffix += 1;
    };
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("创建本地文件目录失败: {}", e))?;
    }
    tokio::fs::write(&path, "")
        .await
        .map_err(|e| format!("创建本地文件失败: {}", e))?;
    let metadata = DraftMetadata {
        title: trimmed.to_string(),
        created_at: now,
        platform: "local".into(),
        problem_id: problem_id.clone(),
        file_stem: path
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("main")
            .to_string(),
        statement_markdown: String::new(),
    };
    write_source_metadata(&path, &metadata)?;
    Ok(DraftFileInfo {
        platform: "local".into(),
        problem_id,
        title: Some(trimmed.to_string()),
        language,
        path: path.to_string_lossy().into_owned(),
        created_at: now,
        unbound: true,
        statement_markdown: String::new(),
    })
}

fn draft_info_for_path(path: &Path) -> Option<DraftFileInfo> {
    if matches!(
        path.file_name().and_then(|value| value.to_str()),
        Some("acm_python_debugger.py" | "debug-controller.py")
    ) {
        return None;
    }
    let language = source_language(path)?.to_string();
    let metadata = read_source_metadata(path);
    let statement_markdown = metadata
        .as_ref()
        .map(|item| item.statement_markdown.clone())
        .unwrap_or_default();
    let file_metadata = std::fs::metadata(path).ok();
    let created_at = metadata
        .as_ref()
        .map(|item| item.created_at)
        .filter(|value| *value > 0)
        .or_else(|| {
            file_metadata
                .and_then(|item| item.created().or_else(|_| item.modified()).ok())
                .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|duration| duration.as_secs())
        })
        .unwrap_or_else(unix_now);
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("untitled");
    let (platform, problem_id, title, unbound) = if let Some(metadata) = metadata {
        let inferred_problem = path
            .parent()
            .and_then(|value| value.file_name())
            .and_then(|value| value.to_str())
            .unwrap_or(stem);
        let inferred_platform = path
            .parent()
            .and_then(|value| value.parent())
            .and_then(|value| value.file_name())
            .and_then(|value| value.to_str())
            .filter(|value| matches!(*value, "codeforces" | "luogu" | "atcoder" | "qoj" | "local"))
            .unwrap_or("local");
        let platform = if metadata.platform.is_empty() {
            inferred_platform.into()
        } else {
            metadata.platform
        };
        let mut hasher = DefaultHasher::new();
        path.to_string_lossy().hash(&mut hasher);
        let problem_id = if metadata.problem_id.is_empty() {
            if inferred_platform == "local" {
                format!("local_{:x}", hasher.finish())
            } else {
                inferred_problem.to_string()
            }
        } else {
            metadata.problem_id
        };
        let title = if metadata.title.is_empty() {
            stem.to_string()
        } else {
            metadata.title
        };
        let unbound = platform == "local";
        (platform, problem_id, Some(title), unbound)
    } else {
        let mut hasher = DefaultHasher::new();
        path.to_string_lossy().hash(&mut hasher);
        (
            "local".into(),
            format!("local_{:x}", hasher.finish()),
            Some(stem.to_string()),
            true,
        )
    };
    Some(DraftFileInfo {
        platform,
        problem_id,
        title,
        language,
        path: path.to_string_lossy().into_owned(),
        created_at,
        unbound,
        statement_markdown,
    })
}

// Freeze the existing path-derived id before a file or folder is moved. The
// original id is kept so tests already stored under it remain reachable.
fn ensure_workspace_bindings(path: &Path) -> Result<(), String> {
    if std::fs::symlink_metadata(path)
        .map_err(|e| e.to_string())?
        .file_type()
        .is_symlink()
    {
        return Err("不能移动包含符号链接的文件夹".into());
    }
    if path.is_dir() {
        for child in std::fs::read_dir(path).map_err(|e| e.to_string())? {
            ensure_workspace_bindings(&child.map_err(|e| e.to_string())?.path())?;
        }
    } else if !source_metadata_path(path).exists() {
        if let Some(info) = draft_info_for_path(path) {
            let metadata = DraftMetadata {
                platform: info.platform,
                problem_id: info.problem_id,
                title: info.title.unwrap_or_default(),
                created_at: info.created_at,
                statement_markdown: info.statement_markdown,
                file_stem: path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned(),
            };
            write_source_metadata(path, &metadata)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn get_workspace_draft_info(
    app: AppHandle,
    path: String,
) -> Result<DraftFileInfo, String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    if !target.is_file() {
        return Err("请选择代码文件".into());
    }
    ensure_workspace_bindings(Path::new(&path))?;
    draft_info_for_path(Path::new(&path)).ok_or_else(|| "该文件不是可运行代码".into())
}

const TENSOR_LESSON_DIRECTORIES: [(&str, &str); 6] = [
    ("tensor-create", "01 Tensor 创建与类型"),
    ("tensor-shape", "02 Shape 与维度变换"),
    ("tensor-broadcast", "03 广播与批处理"),
    ("tensor-matmul", "04 矩阵乘法与线性层"),
    ("tensor-autograd", "05 Autograd 与梯度"),
    ("tensor-step", "06 一次参数更新"),
];
const TENSOR_MODULE_DIRECTORY: &str = "PyTorch - Tensor 基础";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspacePathMove {
    old_path: String,
    new_path: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResearchWorkspaceLayout {
    module_path: String,
    moves: Vec<WorkspacePathMove>,
}

fn organize_research_workspace_in(root: &Path, only_legacy: Option<&str>) -> Result<ResearchWorkspaceLayout, String> {
    static ORGANIZE_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    let _guard = ORGANIZE_LOCK.get_or_init(|| Mutex::new(())).lock().map_err(|error| error.to_string())?;
    let module = root.join(TENSOR_MODULE_DIRECTORY);
    std::fs::create_dir_all(&module).map_err(|error| format!("创建科研模块目录失败: {error}"))?;
    let mut moves = Vec::new();
    for (lesson_id, directory_name) in TENSOR_LESSON_DIRECTORIES {
        let folder = module.join(directory_name);
        std::fs::create_dir_all(&folder).map_err(|error| format!("创建知识点目录失败: {error}"))?;
        if only_legacy.is_some_and(|selected| selected != lesson_id) { continue; }
        let file_name = format!("{}.py", lesson_id.replace('-', "_"));
        let legacy = root.join(&file_name);
        if !legacy.is_file() { continue; }
        ensure_workspace_bindings(&legacy)?;
        let mut target = folder.join(&file_name);
        if target.exists() || source_metadata_path(&target).exists() {
            target = available_copy_target(&folder, &legacy);
        }
        if source_metadata_path(&target).exists() {
            return Err("练习目录中存在同名记录文件，请先检查目录内容".into());
        }
        std::fs::rename(&legacy, &target).map_err(|error| format!("迁移练习文件失败: {error}"))?;
        let legacy_metadata = source_metadata_path(&legacy);
        if legacy_metadata.exists() {
            if let Err(error) = std::fs::rename(&legacy_metadata, source_metadata_path(&target)) {
                let _ = std::fs::rename(&target, &legacy);
                return Err(format!("迁移练习记录失败: {error}"));
            }
        }
        moves.push(WorkspacePathMove {
            old_path: legacy.to_string_lossy().into_owned(),
            new_path: target.to_string_lossy().into_owned(),
        });
    }
    if !moves.is_empty() {
        if let Ok(mut cache) = draft_cache().lock() { cache.clear(); }
    }
    Ok(ResearchWorkspaceLayout { module_path: module.to_string_lossy().into_owned(), moves })
}

#[tauri::command]
pub async fn organize_research_workspace(app: AppHandle) -> Result<ResearchWorkspaceLayout, String> {
    let root = workspace_root(&app)?;
    tauri::async_runtime::spawn_blocking(move || organize_research_workspace_in(&root, None))
        .await.map_err(|error| error.to_string())?
}

fn ensure_learning_source(root: &Path, lesson_id: &str, code: &str) -> Result<PathBuf, String> {
    let Some((_, directory_name)) = TENSOR_LESSON_DIRECTORIES.iter().find(|(id, _)| *id == lesson_id) else {
        return Err("未开放的学习节点".into());
    };
    let layout = organize_research_workspace_in(root, Some(lesson_id))?;
    let file_name = format!("{}.py", lesson_id.replace('-', "_"));
    let legacy = root.join(&file_name);
    if let Some(moved) = layout.moves.iter().find(|item| item.old_path == legacy.to_string_lossy()) {
        return Ok(PathBuf::from(&moved.new_path));
    }
    let target = PathBuf::from(layout.module_path).join(directory_name).join(file_name);
    if target.exists() {
        // Reopen the same attempt even if the progress write previously failed.
        let existing = canonical_workspace_target(root, &target)?;
        if !existing.is_file() { return Err("练习路径已被文件夹占用".into()); }
        return Ok(target);
    }
    let mut source = std::fs::OpenOptions::new().write(true).create_new(true).open(&target).map_err(|error| error.to_string())?;
    std::io::Write::write_all(&mut source, code.as_bytes()).map_err(|error| error.to_string())?;
    Ok(target)
}

#[tauri::command]
pub async fn prepare_learning_exercise(app: AppHandle, lesson_id: String, code: String, check_code: Option<String>, source_path: Option<String>, legacy_check_code: Option<String>, directory_segments: Option<Vec<String>>, workspace_path: Option<String>) -> Result<DraftFileInfo, String> {
    let root = PathBuf::from(workspace_root_path(app.clone()).await?);
    let target = if let Some(segments) = directory_segments {
        if !lesson_id.starts_with("user-lesson:") || segments.len()!=4 || segments.first().map(String::as_str)!=Some("自建学习计划") { return Err("自建知识点路径无效".into()); }
        if let Some(path) = workspace_path {
            let plan_root = canonical_workspace_parent(&root, Some(&path))?;
            let owner = std::fs::read_to_string(plan_root.join(".learning-plan-id")).map_err(|_| "学习计划工作区不存在")?;
            if !owner.starts_with("user-plan:") { return Err("学习计划工作区无效".into()); }
            ensure_custom_learning_example(&plan_root, &segments[2..], &code, check_code.as_deref().unwrap_or(""), source_path.as_deref())?
        } else { ensure_custom_learning_example(&root, &segments, &code, check_code.as_deref().unwrap_or(""), source_path.as_deref())? }
    } else if let Some(check) = check_code {
        ensure_learning_example(&root, &lesson_id, &code, &check, source_path.as_deref(), legacy_check_code.as_deref())?
    } else { ensure_learning_source(&root, &lesson_id, &code)? };
    get_workspace_draft_info(app, target.to_string_lossy().into_owned()).await
}

fn ensure_custom_learning_example(root: &Path, segments: &[String], code: &str, check: &str, source_path: Option<&str>) -> Result<PathBuf, String> {
    let mut folder=canonical_workspace_parent(root,None)?;
    for segment in segments.iter().map(String::as_str).chain(std::iter::once("教程例题")) {
        folder=folder.join(validate_child_name(segment)?);
        std::fs::create_dir_all(&folder).map_err(|error|error.to_string())?;
        folder=canonical_workspace_parent(root,Some(&folder.to_string_lossy()))?;
    }
    let solution=folder.join("solution.py");
    let preserved = if !solution.exists() {
        source_path.map(|path| canonical_workspace_target(root,Path::new(path)).and_then(|path| read_text_file(&path))).transpose()?
    } else { None };
    write_example_file_if_missing(root,&solution,preserved.as_deref().unwrap_or(code))?;
    write_example_file_if_missing(root,&folder.join("check.py"),check)?;
    Ok(solution)
}

fn remove_legacy_example_checks(source: &str, legacy_check: Option<&str>) -> String {
    let normalized = source.replace("\r\n", "\n");
    if let Some(check) = legacy_check.filter(|check| !check.trim().is_empty()) {
        let suffix = format!("\n{}", check.replace("\r\n", "\n").trim());
        if let Some(implementation) = normalized.trim_end().strip_suffix(&suffix) {
            return format!("{}\n", implementation.trim_end().replace("补全 TODO 后运行；断言失败时检查错误信息。", "补全 TODO 后，在同一目录运行 python check.py 验证结果。"));
        }
    }
    source.to_owned()
}

fn ensure_learning_example(root: &Path, lesson_id: &str, code: &str, check: &str, source_path: Option<&str>, legacy_check: Option<&str>) -> Result<PathBuf, String> {
    let Some((_, directory_name)) = TENSOR_LESSON_DIRECTORIES.iter().find(|(id, _)| *id == lesson_id) else {
        return Err("未开放的学习节点".into());
    };
    let layout = organize_research_workspace_in(root, Some(lesson_id))?;
    let lesson_folder = PathBuf::from(layout.module_path).join(directory_name);
    let parent = canonical_workspace_parent(root, Some(&lesson_folder.to_string_lossy()))?;
    let folder = parent.join("教程例题");
    std::fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let folder = canonical_workspace_parent(root, Some(&folder.to_string_lossy()))?;
    let solution = folder.join("solution.py");
    let legacy = parent.join(format!("{}.py", lesson_id.replace('-', "_")));
    let source = source_path.map(PathBuf::from).filter(|path| path.exists())
        .or_else(|| layout.moves.first().map(|item| PathBuf::from(&item.new_path)))
        .or_else(|| legacy.is_file().then_some(legacy));
    let preserved = if !solution.exists() {
        source.map(|path| canonical_workspace_target(root, &path).and_then(|path| read_text_file(&path))).transpose()?
    } else { None };
    let implementation = remove_legacy_example_checks(preserved.as_deref().unwrap_or(code), legacy_check);
    write_example_file_if_missing(root, &solution, &implementation)?;
    let solution_path = canonical_workspace_target(root, &solution)?;
    let existing = read_text_file(&solution_path)?;
    let cleaned = remove_legacy_example_checks(&existing, legacy_check);
    if cleaned != existing {
        // Only the exact historical template suffix is removed; custom code stays intact.
        if read_text_file(&solution_path)? != existing { return Err("例题代码已被外部修改，请重新打开".into()); }
        std::fs::write(&solution_path, cleaned).map_err(|error| error.to_string())?;
    }
    write_example_file_if_missing(root, &folder.join("check.py"), check)?;
    write_example_file_if_missing(root, &folder.join("README.md"), "# 教程例题\n\n在 solution.py 中实现函数，然后在当前目录运行：\n\n```sh\npython check.py\n```\n\ncheck.py 导入同目录的 solution.py 并验证结果。原有例题迁移时保留原代码与原文件；已有文件不会被模板覆盖。\n")?;
    Ok(solution)
}

fn write_example_file_if_missing(root: &Path, path: &Path, text: &str) -> Result<(), String> {
    if path.exists() {
        let existing = canonical_workspace_target(root, path)?;
        if !existing.is_file() { return Err("例题文件路径已被文件夹占用".into()); }
        return Ok(());
    }
    match std::fs::OpenOptions::new().write(true).create_new(true).open(path) {
        Ok(mut file) => std::io::Write::write_all(&mut file, text.as_bytes()).map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
            let existing = canonical_workspace_target(root, path)?;
            if existing.is_file() { Ok(()) } else { Err("例题文件路径已被文件夹占用".into()) }
        }
        Err(error) => Err(error.to_string()),
    }
}

fn read_text_file(path: &Path) -> Result<String, String> {
    let length = std::fs::metadata(path).map_err(|e| e.to_string())?.len();
    if length > 2 * 1024 * 1024 {
        return Err("文本编辑器支持不超过 2 MB 的文件，请使用系统应用打开".into());
    }
    let text = std::fs::read_to_string(path)
        .map_err(|_| "该文件不是 UTF-8 文本，请使用系统应用打开".to_string())?;
    if text.contains('\0') {
        return Err("该文件包含二进制内容，请使用系统应用打开".into());
    }
    Ok(text)
}

#[tauri::command]
pub async fn read_workspace_text(app: AppHandle, path: String) -> Result<String, String> {
    let root = root_for_path(&app, Some(&path))?;
    read_text_file(&canonical_workspace_target(&root, Path::new(&path))?)
}

#[tauri::command]
pub async fn save_workspace_text(
    app: AppHandle,
    path: String,
    text: String,
    expected: String,
) -> Result<(), String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    if read_text_file(&target)? != expected {
        return Err("文件已被外部修改，请复制当前内容后重新打开，避免覆盖外部修改".into());
    }
    std::fs::write(target, text).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn create_workspace_text(
    app: AppHandle,
    parent_path: String,
    name: String,
) -> Result<String, String> {
    let root = root_for_path(&app, Some(&parent_path))?;
    let parent = canonical_workspace_parent(&root, Some(&parent_path))?;
    let target = parent.join(validate_child_name(&name)?);
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&target)
        .map_err(|e| format!("新建文件失败: {}", e))?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn open_workspace_system(app: AppHandle, path: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    app.opener()
        .open_path(target.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

fn write_tutorial_asset(parent: &Path, name: &str, bytes: &[u8]) -> Result<String, String> {
    let name = validate_child_name(name)?;
    let extension = Path::new(&name).extension().and_then(|value| value.to_str()).unwrap_or("");
    if !matches!(extension, "py" | "txt" | "bmp" | "md") || bytes.len() > 1024 * 1024 {
        return Err("教程样例格式无效或超过 1 MB".into());
    }
    let target = parent.join(name);
    let mut file = std::fs::OpenOptions::new().write(true).create_new(true).open(&target)
        .map_err(|error| format!("保存样例失败（已有同名文件时不会覆盖）: {}", error))?;
    std::io::Write::write_all(&mut file, bytes).map_err(|error| error.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn create_tutorial_asset(app: AppHandle, parent_path: String, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let root = root_for_path(&app, Some(&parent_path))?;
    let parent = canonical_workspace_parent(&root, Some(&parent_path))?;
    write_tutorial_asset(&parent, &name, &bytes)
}

fn move_file_preserving_contents(source: &Path, target: &Path) -> Result<(), String> {
    if target.exists() {
        let same = std::fs::read(source).ok() == std::fs::read(target).ok();
        if same {
            std::fs::remove_file(source).map_err(|e| format!("清理旧代码文件失败: {}", e))?;
            return Ok(());
        }
        return Err(format!(
            "迁移目标已存在不同内容的同名文件: {}",
            target.display()
        ));
    }
    std::fs::rename(source, target)
        .or_else(|_| {
            std::fs::copy(source, target)?;
            std::fs::remove_file(source)
        })
        .map_err(|e| format!("迁移代码文件失败: {}", e))
}

fn flatten_workspace_layout(root: &Path) -> Result<(), String> {
    let mut sources = Vec::new();
    fn visit(directory: &Path, sources: &mut Vec<(PathBuf, Option<DraftMetadata>)>) {
        let Ok(entries) = std::fs::read_dir(directory) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                visit(&path, sources);
            } else if source_language(&path).is_some() {
                let metadata = read_source_metadata(&path);
                sources.push((path, metadata));
            }
        }
    }
    visit(root, &mut sources);
    for (source, captured_metadata) in sources {
        let Ok(relative) = source.strip_prefix(root) else {
            continue;
        };
        let parts: Vec<String> = relative
            .components()
            .map(|item| item.as_os_str().to_string_lossy().into_owned())
            .collect();
        let dated_old_layout = parts.len() >= 6
            && parts[0].len() == 4
            && parts[0].chars().all(|c| c.is_ascii_digit())
            && matches!(
                parts[3].as_str(),
                "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
            );
        let legacy_layout = parts.len() >= 3
            && matches!(
                parts[0].as_str(),
                "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
            );
        if !dated_old_layout && !legacy_layout {
            continue;
        }
        let mut metadata = captured_metadata.unwrap_or_default();
        let (day_directory, filename) = if dated_old_layout {
            if metadata.platform.is_empty() {
                metadata.platform = parts[3].clone();
            }
            if metadata.problem_id.is_empty() {
                metadata.problem_id = parts[4].clone();
            }
            (
                root.join(&parts[0]).join(&parts[1]).join(&parts[2]),
                source.file_name().unwrap().to_owned(),
            )
        } else {
            if metadata.platform.is_empty() {
                metadata.platform = parts[0].clone();
            }
            if metadata.problem_id.is_empty() {
                metadata.problem_id = parts[1].clone();
            }
            if metadata.created_at == 0 {
                metadata.created_at = unix_now();
            }
            let title = if metadata.title.is_empty() {
                parts[1].clone()
            } else {
                metadata.title.clone()
            };
            let (directory, stem) = dated_draft_directory(
                root,
                metadata.created_at,
                &metadata.platform,
                &metadata.problem_id,
                &title,
            );
            let ext = source.extension().unwrap_or_default();
            (
                directory,
                std::ffi::OsString::from(format!("{}.{}", stem, ext.to_string_lossy())),
            )
        };
        std::fs::create_dir_all(&day_directory).map_err(|e| format!("建立日期目录失败: {}", e))?;
        let target = day_directory.join(filename);
        let old_parent = source.parent().map(Path::to_path_buf);
        let old_sidecar = source_metadata_path(&source);
        move_file_preserving_contents(&source, &target)?;
        metadata.file_stem = target
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("main")
            .to_string();
        if metadata.created_at == 0 {
            metadata.created_at = std::fs::metadata(&target)
                .ok()
                .and_then(|item| item.created().or_else(|_| item.modified()).ok())
                .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|duration| duration.as_secs())
                .unwrap_or_else(unix_now);
        }
        write_source_metadata(&target, &metadata)?;
        if old_sidecar != source_metadata_path(&target) {
            let _ = std::fs::remove_file(old_sidecar);
        }
        if let Some(mut directory) = old_parent {
            let _ = std::fs::remove_file(directory.join(".acm-meta.json"));
            while directory != day_directory && directory.starts_with(root) {
                if std::fs::remove_dir(&directory).is_err() {
                    break;
                }
                let Some(parent) = directory.parent() else {
                    break;
                };
                directory = parent.to_path_buf();
            }
        }
    }
    let generated_names = [
        "main.exe",
        "debug-main.exe",
        "debug-input.txt",
        "acm-debug.gdb",
        "acm_python_debugger.py",
        "debug-controller.py",
    ];
    let mut old_directories = Vec::new();
    fn collect_old_directories(root: &Path, directory: &Path, output: &mut Vec<PathBuf>) {
        let Ok(entries) = std::fs::read_dir(directory) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                collect_old_directories(root, &path, output);
                output.push(path);
            }
        }
    }
    collect_old_directories(root, root, &mut old_directories);
    old_directories.sort_by_key(|path| std::cmp::Reverse(path.components().count()));
    for directory in old_directories {
        let Ok(relative) = directory.strip_prefix(root) else {
            continue;
        };
        let parts: Vec<String> = relative
            .components()
            .map(|item| item.as_os_str().to_string_lossy().into_owned())
            .collect();
        let old_problem_directory = (parts.len() >= 5
            && parts[0].len() == 4
            && matches!(
                parts[3].as_str(),
                "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
            ))
            || (parts.len() >= 2
                && matches!(
                    parts[0].as_str(),
                    "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
                ));
        let old_source_directory = (parts.len() == 4
            && parts[0].len() == 4
            && matches!(
                parts[3].as_str(),
                "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
            ))
            || (parts.len() == 1
                && matches!(
                    parts[0].as_str(),
                    "codeforces" | "luogu" | "atcoder" | "qoj" | "local"
                ));
        if old_problem_directory {
            for name in generated_names {
                let _ = std::fs::remove_file(directory.join(name));
            }
            let _ = std::fs::remove_file(directory.join(".acm-meta.json"));
        }
        if old_problem_directory || old_source_directory {
            let _ = std::fs::remove_dir(&directory);
        }
    }
    if let Ok(mut cache) = draft_cache().lock() {
        cache.clear();
    }
    Ok(())
}

#[cfg(test)]
fn collect_workspace_entries(directory: &Path) -> Vec<WorkspaceEntry> {
    collect_workspace_entries_bounded(directory, 0, &mut 10_000, false)
}

fn collect_workspace_entries_bounded(
    directory: &Path,
    depth: usize,
    remaining: &mut usize,
    show_hidden: bool,
) -> Vec<WorkspaceEntry> {
    let mut entries = Vec::new();
    if depth > 32 || *remaining == 0 {
        return entries;
    }
    let Ok(children) = std::fs::read_dir(directory) else {
        return entries;
    };
    for child in children.flatten() {
        if *remaining == 0 {
            break;
        }
        let path = child.path();
        let name = child.file_name().to_string_lossy().into_owned();
        let metadata = name == ".acm-meta.json" || name.ends_with(".acm-meta.json");
        if metadata
            || (!show_hidden
                && name.starts_with('.'))
            || child.file_type().map(|t| t.is_symlink()).unwrap_or(true)
        {
            continue;
        }
        *remaining -= 1;
        if path.is_dir() {
            entries.push(WorkspaceEntry {
                name,
                path: path.to_string_lossy().into_owned(),
                is_directory: true,
                language: None,
                draft: None,
                children: collect_workspace_entries_bounded(
                    &path,
                    depth + 1,
                    remaining,
                    show_hidden,
                ),
            });
        } else {
            let draft = draft_info_for_path(&path);
            entries.push(WorkspaceEntry {
                name,
                path: path.to_string_lossy().into_owned(),
                is_directory: false,
                language: draft.as_ref().map(|file| file.language.clone()),
                draft,
                children: Vec::new(),
            });
        }
    }
    entries.sort_by(|a, b| {
        b.is_directory
            .cmp(&a.is_directory)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    entries
}

#[tauri::command]
pub async fn list_workspace_entries(
    app: AppHandle,
    root_path: Option<String>,
    show_hidden: Option<bool>,
) -> Result<Vec<WorkspaceEntry>, String> {
    let root = root_for_path(&app, root_path.as_deref())?;
    let builtin = std::fs::canonicalize(workspace_root(&app)?).ok();
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| format!("创建代码目录失败: {}", e))?;
    tauri::async_runtime::spawn_blocking(move || {
        if builtin.as_ref() == std::fs::canonicalize(&root).ok().as_ref() {
            flatten_workspace_layout(&root)?;
        }
        Ok::<_, String>(collect_workspace_entries_bounded(
            &root,
            0,
            &mut 10_000,
            show_hidden.unwrap_or(false),
        ))
    })
    .await
    .map_err(|e| format!("扫描资源管理器失败: {}", e))?
}

#[tauri::command]
pub async fn workspace_root_path(app: AppHandle) -> Result<String, String> {
    let root = workspace_root(&app)?;
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| format!("创建代码目录失败: {}", e))?;
    Ok(root.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn create_workspace_folder(
    app: AppHandle,
    parent_path: Option<String>,
    name: String,
    reuse_existing: Option<bool>,
) -> Result<String, String> {
    let root = root_for_path(&app, parent_path.as_deref())?;
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| e.to_string())?;
    let parent = canonical_workspace_parent(&root, parent_path.as_deref())?;
    let target = parent.join(validate_child_name(&name)?);
    if target.exists() {
        if reuse_existing.unwrap_or(false) && target.is_dir() {
            return canonical_workspace_parent(&root, Some(&target.to_string_lossy()))
                .map(|path| path.to_string_lossy().into_owned());
        }
        return Err("同名文件或文件夹已经存在".into());
    }
    if let Err(error) = tokio::fs::create_dir(&target).await {
        if reuse_existing.unwrap_or(false) && error.kind() == std::io::ErrorKind::AlreadyExists && target.is_dir() {
            return canonical_workspace_parent(&root, Some(&target.to_string_lossy()))
                .map(|path| path.to_string_lossy().into_owned());
        }
        return Err(format!("创建文件夹失败: {}", error));
    }
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn create_workspace_file(
    app: AppHandle,
    parent_path: Option<String>,
    name: String,
    language: String,
) -> Result<DraftFileInfo, String> {
    let root = root_for_path(&app, parent_path.as_deref())?;
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| e.to_string())?;
    let parent = if parent_path
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .is_none()
    {
        let now = Local::now();
        let dated = root
            .join(format!("{:04}", now.year()))
            .join(format!("{:02}", now.month()))
            .join(format!("{:02}", now.day()));
        tokio::fs::create_dir_all(&dated)
            .await
            .map_err(|e| format!("建立日期目录失败: {}", e))?;
        canonical_workspace_parent(&root, dated.to_str())?
    } else {
        canonical_workspace_parent(&root, parent_path.as_deref())?
    };
    let raw_name = validate_child_name(&name)?;
    let requested_extension = Path::new(&raw_name)
        .extension()
        .and_then(|value| value.to_str());
    let filename = if let Some(ext) = requested_extension {
        if !matches!(ext.to_ascii_lowercase().as_str(), "cpp" | "py" | "java") {
            return Err("仅支持创建 .cpp、.py 和 .java 代码文件".into());
        }
        raw_name
    } else {
        format!("{}.{}", raw_name, extension(&language)?)
    };
    let target = parent.join(filename);
    if target.exists() {
        return Err("同名文件已经存在".into());
    }
    tokio::fs::write(&target, "")
        .await
        .map_err(|e| format!("创建代码文件失败: {}", e))?;
    let metadata = DraftMetadata {
        title: target
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("未命名")
            .to_string(),
        statement_markdown: String::new(),
        created_at: unix_now(),
        platform: "local".into(),
        problem_id: format!("local_{}", unix_now_millis()),
        file_stem: target
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("main")
            .to_string(),
    };
    write_source_metadata(&target, &metadata)?;
    draft_info_for_path(&target).ok_or_else(|| "无法识别新建代码文件的语言".into())
}

#[tauri::command]
pub async fn read_workspace_file(app: AppHandle, path: String) -> Result<String, String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    if target.is_dir() {
        return Err("不能把文件夹作为代码打开".into());
    }
    tokio::fs::read_to_string(target)
        .await
        .map_err(|e| format!("读取代码文件失败: {}", e))
}

#[tauri::command]
pub async fn save_workspace_file(app: AppHandle, path: String, code: String) -> Result<(), String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    if target.is_dir() {
        return Err("不能向文件夹保存代码".into());
    }
    tokio::fs::write(target, code)
        .await
        .map_err(|e| format!("保存代码文件失败: {}", e))
}

#[tauri::command]
pub async fn save_local_statement(
    app: AppHandle,
    path: String,
    statement_markdown: String,
    title: Option<String>,
) -> Result<(), String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    if target.is_dir() {
        return Err("不能给文件夹保存题面".into());
    }
    let info =
        draft_info_for_path(&target).ok_or_else(|| "无法识别当前本地代码文件".to_string())?;
    if !info.unbound {
        return Err("只允许编辑未绑定 OJ 的本地代码文件题面".into());
    }
    let mut metadata = read_source_metadata(&target).unwrap_or_else(|| DraftMetadata {
        title: info.title.unwrap_or_else(|| info.problem_id.clone()),
        created_at: info.created_at,
        platform: "local".into(),
        problem_id: info.problem_id,
        file_stem: target
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("main")
            .to_string(),
        statement_markdown: String::new(),
    });
    metadata.statement_markdown = statement_markdown;
    if let Some(title) = title
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
    {
        metadata.title = title;
    }
    write_source_metadata(&target, &metadata)
}

/// Image ownership is limited to editable, unbound source files inside the workspace.
pub(crate) fn validate_statement_image_owner(app: &AppHandle, path: &str) -> Result<(), String> {
    let root = root_for_path(app, Some(path))?;
    validate_statement_image_path(&root, Path::new(path))
}

fn validate_statement_image_path(root: &Path, path: &Path) -> Result<(), String> {
    let target = canonical_workspace_target(root, path)?;
    if target.is_file() && draft_info_for_path(&target).is_some_and(|info| info.unbound) {
        Ok(())
    } else {
        Err("图片只能插入未绑定 OJ 的本地代码文件题面".into())
    }
}

#[tauri::command]
pub async fn rename_workspace_entry(
    app: AppHandle,
    path: String,
    new_name: String,
) -> Result<String, String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    ensure_workspace_bindings(Path::new(&path))?;
    let parent = target
        .parent()
        .ok_or_else(|| "无法重命名代码目录根节点".to_string())?;
    let raw_name = validate_child_name(&new_name)?;
    let new_name = if target.is_file() && Path::new(&raw_name).extension().is_none() {
        match target.extension().and_then(|value| value.to_str()) {
            Some(ext) => format!("{}.{}", raw_name, ext),
            None => raw_name,
        }
    } else {
        raw_name
    };
    let destination = parent.join(new_name);
    if source_language(&target).is_some() && target.extension() != destination.extension() {
        return Err("代码文件重命名时请保留原来的语言扩展名".into());
    }
    if destination.exists() {
        return Err("同名文件或文件夹已经存在".into());
    }
    let managed = target
        .is_file()
        .then(|| read_source_metadata(&target))
        .flatten();
    if let Some(mut metadata) = managed {
        let old_stem = target
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("");
        let new_stem = destination
            .file_stem()
            .and_then(|value| value.to_str())
            .unwrap_or("");
        if metadata.file_stem == old_stem && !new_stem.is_empty() {
            let mut variants = Vec::new();
            for entry in std::fs::read_dir(parent)
                .map_err(|e| e.to_string())?
                .flatten()
            {
                let variant = entry.path();
                if source_language(&variant).is_some()
                    && variant.file_stem().and_then(|value| value.to_str()) == Some(old_stem)
                {
                    let renamed = parent.join(format!(
                        "{}.{}",
                        new_stem,
                        variant.extension().unwrap().to_string_lossy()
                    ));
                    if renamed.exists() && renamed != variant {
                        return Err("重命名后的代码文件已经存在".into());
                    }
                    variants.push((variant, renamed));
                }
            }
            for (source, renamed) in variants {
                let old_sidecar = source_metadata_path(&source);
                tokio::fs::rename(&source, &renamed)
                    .await
                    .map_err(|e| format!("重命名失败: {}", e))?;
                let _ = tokio::fs::remove_file(old_sidecar).await;
                write_source_metadata(&renamed, &metadata)?;
            }
            metadata.file_stem = new_stem.to_string();
            if metadata.platform == "local" && metadata.title == old_stem {
                metadata.title = new_stem.to_string();
            }
            for entry in std::fs::read_dir(parent)
                .map_err(|e| e.to_string())?
                .flatten()
            {
                let variant = entry.path();
                if source_language(&variant).is_some()
                    && variant.file_stem().and_then(|value| value.to_str()) == Some(new_stem)
                {
                    write_source_metadata(&variant, &metadata)?;
                }
            }
        } else {
            tokio::fs::rename(&target, &destination)
                .await
                .map_err(|e| format!("重命名失败: {}", e))?;
        }
    } else {
        tokio::fs::rename(&target, &destination)
            .await
            .map_err(|e| format!("重命名失败: {}", e))?;
    }
    if let Ok(mut cache) = draft_cache().lock() {
        cache.clear();
    }
    Ok(destination.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn delete_workspace_entry(app: AppHandle, path: String) -> Result<(), String> {
    let root = root_for_path(&app, Some(&path))?;
    let target = canonical_workspace_target(&root, Path::new(&path))?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut paths = vec![target.clone()];
        let sidecar = source_metadata_path(&target);
        if target.is_file() && sidecar.exists() {
            paths.push(sidecar);
        }
        trash::delete_all(paths).map_err(|e| format!("无法移到回收站，文件未被永久删除: {}", e))
    })
    .await
    .map_err(|e| e.to_string())??;
    if let Ok(mut cache) = draft_cache().lock() {
        cache.clear();
    }
    Ok(())
}

fn available_copy_target(parent: &Path, source: &Path) -> PathBuf {
    let original = source.file_name().unwrap_or_default().to_string_lossy();
    let (stem, extension) = if source.is_file() {
        (
            source
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            source
                .extension()
                .map(|value| value.to_string_lossy().into_owned()),
        )
    } else {
        (original.into_owned(), None)
    };
    for suffix in 1..10_000 {
        let label = if suffix == 1 {
            format!("{} - 副本", stem)
        } else {
            format!("{} - 副本 ({})", stem, suffix)
        };
        let name = extension
            .as_ref()
            .map(|ext| format!("{}.{}", label, ext))
            .unwrap_or(label);
        let candidate = parent.join(name);
        if !candidate.exists() {
            return candidate;
        }
    }
    parent.join(format!("{}-{}", stem, unix_now_millis()))
}

fn copy_directory_recursive(source: &Path, target: &Path) -> Result<(), String> {
    std::fs::create_dir(target).map_err(|e| format!("创建目标文件夹失败: {}", e))?;
    for entry in std::fs::read_dir(source)
        .map_err(|e| format!("读取源文件夹失败: {}", e))?
        .flatten()
    {
        let child = entry.path();
        let destination = target.join(entry.file_name());
        if child.is_dir() {
            copy_directory_recursive(&child, &destination)?;
        } else {
            std::fs::copy(&child, &destination).map_err(|e| format!("复制文件失败: {}", e))?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn paste_workspace_entry(
    app: AppHandle,
    source_path: String,
    destination_path: Option<String>,
    cut: bool,
) -> Result<String, String> {
    let root = root_for_path(&app, Some(&source_path))?;
    let source = canonical_workspace_target(&root, Path::new(&source_path))?;
    let source_was_file = source.is_file();
    let destination_root = root_for_path(&app, destination_path.as_deref())?;
    let destination_parent =
        canonical_workspace_parent(&destination_root, destination_path.as_deref())?;
    if source.is_dir() && destination_parent.starts_with(&source) {
        return Err("不能把文件夹粘贴到它自身或其子文件夹中".into());
    }
    ensure_workspace_bindings(Path::new(&source_path))?;
    let mut target = destination_parent.join(source.file_name().unwrap_or_default());
    if target == source {
        if cut {
            return Ok(source.to_string_lossy().into_owned());
        }
        target = available_copy_target(&destination_parent, &source);
    } else if target.exists() {
        target = available_copy_target(&destination_parent, &source);
    }
    if cut {
        tokio::fs::rename(&source, &target)
            .await
            .map_err(|e| format!("移动失败: {}", e))?;
        if source_was_file {
            let sidecar = source_metadata_path(&source);
            if sidecar.exists() {
                let _ = tokio::fs::rename(sidecar, source_metadata_path(&target)).await;
            }
        }
    } else if source.is_dir() {
        let source_clone = source.clone();
        let target_clone = target.clone();
        tauri::async_runtime::spawn_blocking(move || {
            copy_directory_recursive(&source_clone, &target_clone)
        })
        .await
        .map_err(|e| format!("复制任务失败: {}", e))??;
    } else {
        tokio::fs::copy(&source, &target)
            .await
            .map_err(|e| format!("复制文件失败: {}", e))?;
        let sidecar = source_metadata_path(&source);
        if sidecar.exists() {
            let _ = tokio::fs::copy(sidecar, source_metadata_path(&target)).await;
        }
    }
    if let Ok(mut cache) = draft_cache().lock() {
        cache.clear();
    }
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn load_learning_profile(app: AppHandle) -> Result<LearningProfile, String> {
    let root = data_center::root(&app)?;
    let path = root.join("learning-profile.json");
    match tokio::fs::read_to_string(path).await {
        Ok(content) => serde_json::from_str(&content).map_err(|e| format!("学习档案损坏: {}", e)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(LearningProfile::default()),
        Err(e) => Err(format!("读取学习档案失败: {}", e)),
    }
}

#[tauri::command]
pub async fn save_learning_profile(app: AppHandle, profile: LearningProfile) -> Result<(), String> {
    let root = data_center::root(&app)?;
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| format!("创建数据目录失败: {}", e))?;
    let path = root.join("learning-profile.json");
    let json =
        serde_json::to_vec_pretty(&profile).map_err(|e| format!("序列化学习档案失败: {}", e))?;
    tokio::fs::write(&path, json)
        .await
        .map_err(|e| format!("保存学习档案失败: {}", e))?;
    Ok(())
}

fn normalize_codeforces_translation_id(problem_id: &str) -> Result<String, String> {
    let normalized = problem_id.trim().to_ascii_uppercase();
    let valid =
        regex::Regex::new(r"^\d+[A-Z][A-Z0-9]*$").expect("Codeforces problem id regex is valid");
    if !valid.is_match(&normalized) {
        return Err("Codeforces 题号格式无效".into());
    }
    Ok(normalized)
}

fn codeforces_translation_path(app: &AppHandle, problem_id: &str) -> Result<PathBuf, String> {
    let normalized = normalize_codeforces_translation_id(problem_id)?;
    Ok(data_center::root(app)?
        .join("translations")
        .join("codeforces")
        .join(format!("{}.md", normalized)))
}

fn normalize_oj_translation(platform: &str, problem_id: &str) -> Result<(String, String), String> {
    let platform = platform.trim().to_ascii_lowercase();
    let id = problem_id.trim().to_ascii_uppercase();
    let valid = match platform.as_str() {
        "codeforces" => regex::Regex::new(r"^\d+[A-Z][A-Z0-9]*$")
            .unwrap()
            .is_match(&id),
        "atcoder" => regex::Regex::new(r"^[A-Z0-9]+(?:_[A-Z0-9]+)+$")
            .unwrap()
            .is_match(&id),
        "luogu" => regex::Regex::new(r"^[A-Z0-9][A-Z0-9_-]{0,79}$")
            .unwrap()
            .is_match(&id),
        "qoj" => regex::Regex::new(r"^(?:\d+|C\d+[A-Z][A-Z0-9_]*)$")
            .unwrap()
            .is_match(&id),
        _ => return Err("该平台不支持本地 AI 译文".into()),
    };
    if !valid {
        return Err(format!("{} 题号格式无效", platform));
    }
    Ok((platform, id))
}

fn oj_translation_path(
    app: &AppHandle,
    platform: &str,
    problem_id: &str,
) -> Result<PathBuf, String> {
    let (platform, id) = normalize_oj_translation(platform, problem_id)?;
    Ok(data_center::root(app)?
        .join("translations")
        .join(platform)
        .join(format!("{id}.md")))
}

#[tauri::command]
pub async fn load_oj_translation(
    app: AppHandle,
    platform: String,
    problem_id: String,
) -> Result<Option<String>, String> {
    let path = oj_translation_path(&app, &platform, &problem_id)?;
    match tokio::fs::read_to_string(path).await {
        Ok(content) if content.trim().is_empty() => Ok(None),
        Ok(content) => Ok(Some(content)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("读取本地译文失败: {error}")),
    }
}

#[tauri::command]
pub async fn save_oj_translation(
    app: AppHandle,
    platform: String,
    problem_id: String,
    content: String,
) -> Result<(), String> {
    if content.trim().is_empty() {
        return Err("不能保存空白译文".into());
    }
    let path = oj_translation_path(&app, &platform, &problem_id)?;
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("创建译文目录失败: {e}"))?;
    }
    tokio::fs::write(path, content)
        .await
        .map_err(|e| format!("保存本地译文失败: {e}"))
}

#[tauri::command]
pub async fn load_cf_translation(
    app: AppHandle,
    problem_id: String,
) -> Result<Option<String>, String> {
    let path = codeforces_translation_path(&app, &problem_id)?;
    match tokio::fs::read_to_string(path).await {
        Ok(content) if content.trim().is_empty() => Ok(None),
        Ok(content) => Ok(Some(content)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("读取本地译文失败: {}", error)),
    }
}

#[tauri::command]
pub async fn save_cf_translation(
    app: AppHandle,
    problem_id: String,
    content: String,
) -> Result<(), String> {
    if content.trim().is_empty() {
        return Err("不能保存空白译文".into());
    }
    let path = codeforces_translation_path(&app, &problem_id)?;
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("创建译文目录失败: {}", e))?;
    }
    tokio::fs::write(path, content)
        .await
        .map_err(|e| format!("保存本地译文失败: {}", e))
}

#[tauri::command]
pub async fn load_submissions(app: AppHandle) -> Result<Vec<serde_json::Value>, String> {
    let path = data_center::root(&app)?.join("submissions.json");
    match tokio::fs::read_to_string(path).await {
        Ok(json) => serde_json::from_str(&json).map_err(|e| format!("提交记录损坏: {}", e)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(vec![]),
        Err(e) => Err(format!("读取提交记录失败: {}", e)),
    }
}

#[tauri::command]
pub async fn save_submissions(
    app: AppHandle,
    submissions: Vec<serde_json::Value>,
) -> Result<(), String> {
    let root = data_center::root(&app)?;
    tokio::fs::create_dir_all(&root)
        .await
        .map_err(|e| format!("创建数据目录失败: {}", e))?;
    let json = serde_json::to_vec_pretty(&submissions)
        .map_err(|e| format!("序列化提交记录失败: {}", e))?;
    tokio::fs::write(root.join("submissions.json"), json)
        .await
        .map_err(|e| format!("保存提交记录失败: {}", e))
}

#[tauri::command]
pub async fn detect_toolchains(app: AppHandle) -> Result<Vec<ToolchainInfo>, String> {
    let definitions = [
        (
            "python",
            "Python",
            "--version",
            "Python 运行/调试",
            "pythonInterpreter",
        ),
    ];
    let mut tasks = JoinSet::new();
    for (index, (id, label, argument, purpose, key)) in definitions.into_iter().enumerate() {
        let executable = data_center::tool_command(&app, key, id);
        tasks.spawn(async move {
            let mut command = Command::new(&executable);
            command.arg(argument);
            let info = match command_output(command, None, Duration::from_secs(5)).await {
                Ok(output) => {
                    let combined = format!(
                        "{}{}",
                        String::from_utf8_lossy(&output.stdout),
                        String::from_utf8_lossy(&output.stderr)
                    );
                    ToolchainInfo {
                        id: id.into(),
                        label: label.into(),
                        available: output.status.success(),
                        version: combined.lines().next().unwrap_or("").trim().to_string(),
                        purpose: purpose.into(),
                    }
                }
                Err(_) => ToolchainInfo {
                    id: id.into(),
                    label: label.into(),
                    available: false,
                    version: format!("无法运行：{}", executable),
                    purpose: purpose.into(),
                },
            };
            (index, info)
        });
    }
    let mut result = Vec::with_capacity(definitions.len());
    while let Some(item) = tasks.join_next().await {
        result.push(item.map_err(|e| format!("检测工具链任务失败: {}", e))?);
    }
    result.sort_by_key(|(index, _)| *index);
    Ok(result.into_iter().map(|(_, info)| info).collect())
}

async fn command_output(
    mut command: Command,
    stdin: Option<&str>,
    limit: Duration,
) -> Result<std::process::Output, String> {
    // GUI applications on Windows otherwise create a visible console for each
    // compiler, runner and debugger child process.
    #[cfg(windows)]
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    command
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    if stdin.is_some() {
        command.stdin(Stdio::piped());
    }
    let mut child = command.spawn().map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound {
            "未找到对应编译器/解释器，请安装并加入 PATH".to_string()
        } else {
            format!("启动进程失败: {}", e)
        }
    })?;
    if let (Some(input), Some(mut pipe)) = (stdin, child.stdin.take()) {
        pipe.write_all(input.as_bytes())
            .await
            .map_err(|e| format!("写入标准输入失败: {}", e))?;
    }
    timeout(limit, child.wait_with_output())
        .await
        .map_err(|_| "__TIMEOUT__".to_string())?
        .map_err(|e| format!("等待进程失败: {}", e))
}

#[cfg(test)]
mod debug_tests {
    #[test]
    fn custom_learning_examples_keep_coupled_paths_and_existing_work() {
        let root = temp_test_dir("custom-learning-plan");
        std::fs::create_dir_all(&root).unwrap();
        let segments = vec!["自建学习计划".into(), "我的计划-12345678".into(), "数据处理-12345678".into(), "均值归一化-12345678".into()];
        let solution = ensure_custom_learning_example(&root, &segments, "def answer(): pass", "assert True", None).unwrap();
        assert!(solution.ends_with("均值归一化-12345678/教程例题/solution.py"));
        assert_eq!(std::fs::read_to_string(solution.parent().unwrap().join("check.py")).unwrap(), "assert True");
        std::fs::write(&solution,"# user code").unwrap();
        ensure_custom_learning_example(&root, &segments, "# new template", "assert False", None).unwrap();
        assert_eq!(std::fs::read_to_string(&solution).unwrap(), "# user code");
        assert_eq!(std::fs::read_to_string(solution.parent().unwrap().join("check.py")).unwrap(), "assert True");
        assert!(ensure_custom_learning_example(&root, &["..".into()], "", "", None).is_err());
        let resolved = std::fs::canonicalize(&root).unwrap();
        assert!(resolved.starts_with(std::fs::canonicalize(std::env::temp_dir()).unwrap()));
        std::fs::remove_dir_all(resolved).unwrap();
    }
    use super::*;
    use std::fs;

    #[test]
    fn learning_example_has_two_scripts_and_preserves_both_on_reopen() {
        let root = temp_test_dir("learning-example-scripts");
        let path = ensure_learning_example(&root, "tensor-create", "# TODO\n", "# checks\n", None, None).unwrap();
        assert_eq!(path.file_name().unwrap(), "solution.py");
        assert_eq!(path.parent().unwrap().file_name().unwrap(), "教程例题");
        let check = path.parent().unwrap().join("check.py");
        assert_eq!(fs::read_to_string(&check).unwrap(), "# checks\n");
        fs::write(&path, "# my answer\n").unwrap();
        fs::write(&check, "# my checks\n").unwrap();
        ensure_learning_example(&root, "tensor-create", "# replacement", "# replacement", None, None).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "# my answer\n");
        assert_eq!(fs::read_to_string(&check).unwrap(), "# my checks\n");
        assert!(ensure_learning_example(&root, "../escape", "", "", None, None).is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn learning_example_copies_legacy_implementation_without_removing_original() {
        let root = temp_test_dir("learning-example-migration");
        let legacy = root.join("tensor_create.py");
        fs::write(&legacy, "# existing answer\n").unwrap();
        let path = ensure_learning_example(&root, "tensor-create", "# TODO", "# check", Some(&legacy.to_string_lossy()), None).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "# existing answer\n");
        assert_eq!(fs::read_to_string(root.join(TENSOR_MODULE_DIRECTORY).join("01 Tensor 创建与类型").join("tensor_create.py")).unwrap(), "# existing answer\n");
        assert!(path.parent().unwrap().join("check.py").is_file());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn learning_example_moves_only_exact_template_checks_out_of_solution() {
        let root = temp_test_dir("learning-example-cleanup");
        let validation = "x = make_tensor()\nassert x.shape == (2, 3)\nprint(\"检查通过\")";
        let implementation = "import torch\n\ndef make_tensor():\n    return torch.ones(2, 3)\n";
        let old = format!("{implementation}\n{validation}\n");
        let source = root.join("tensor_create.py");
        fs::write(&source, old).unwrap();
        let path = ensure_learning_example(&root, "tensor-create", "# TODO", "# new checks", None, Some(validation)).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), implementation);
        fs::write(&path, format!("{implementation}\n{validation}\n")).unwrap();
        ensure_learning_example(&root, "tensor-create", "# TODO", "# new checks", None, Some(validation)).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), implementation);
        let custom = format!("{implementation}\n{validation}\n# my extra notes\n");
        assert_eq!(remove_legacy_example_checks(&custom, Some(validation)), custom);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn learning_exercise_reopens_existing_work_and_rejects_path_escape() {
        let root = temp_test_dir("learning-exercise");
        let path = ensure_learning_source(&root, "tensor-create", "# skeleton").unwrap();
        assert_eq!(path.parent().unwrap().file_name().unwrap(), "01 Tensor 创建与类型");
        fs::write(&path, "# my completed implementation").unwrap();
        assert_eq!(ensure_learning_source(&root, "tensor-create", "# replacement").unwrap(), path);
        assert_eq!(fs::read_to_string(&path).unwrap(), "# my completed implementation");
        assert!(ensure_learning_source(&root, "../escape", "").is_err());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn research_layout_migrates_legacy_exercises_without_changing_their_contents() {
        let root = temp_test_dir("research-layout-migration");
        let legacy = root.join("tensor_create.py");
        fs::write(&legacy, "# my edited answer\n").unwrap();
        let layout = organize_research_workspace_in(&root, None).unwrap();
        let target = root.join(TENSOR_MODULE_DIRECTORY).join("01 Tensor 创建与类型").join("tensor_create.py");
        assert_eq!(layout.moves.len(), 1);
        assert_eq!(layout.moves[0].new_path, target.to_string_lossy());
        assert_eq!(fs::read_to_string(&target).unwrap(), "# my edited answer\n");
        assert!(!legacy.exists());
        assert!(source_metadata_path(&target).exists());
        assert!(root.join(TENSOR_MODULE_DIRECTORY).join("06 一次参数更新").is_dir());
        assert!(organize_research_workspace_in(&root, None).unwrap().moves.is_empty());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn research_layout_keeps_both_files_when_destination_already_exists() {
        let root = temp_test_dir("research-layout-collision");
        let folder = root.join(TENSOR_MODULE_DIRECTORY).join("01 Tensor 创建与类型");
        fs::create_dir_all(&folder).unwrap();
        let destination = folder.join("tensor_create.py");
        fs::write(&destination, "# existing lesson\n").unwrap();
        fs::write(root.join("tensor_create.py"), "# separate legacy answer\n").unwrap();
        let layout = organize_research_workspace_in(&root, None).unwrap();
        assert_eq!(layout.moves.len(), 1);
        assert_ne!(layout.moves[0].new_path, destination.to_string_lossy());
        assert_eq!(fs::read_to_string(&destination).unwrap(), "# existing lesson\n");
        assert_eq!(fs::read_to_string(&layout.moves[0].new_path).unwrap(), "# separate legacy answer\n");
        fs::remove_dir_all(root).unwrap();
    }

    fn temp_test_dir(name: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!("acm-helper-{}-{}", name, std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn safe_segment_keeps_unicode_and_replaces_windows_forbidden_characters() {
        assert_eq!(safe_segment("中文题目"), "中文题目");
        assert_eq!(safe_segment("A/B:C*D?"), "A_B_C_D_");
        assert_eq!(safe_segment("..."), "untitled");
    }

    #[test]
    fn codeforces_translation_ids_cannot_escape_the_cache_directory() {
        assert_eq!(
            normalize_codeforces_translation_id(" 977a ").unwrap(),
            "977A"
        );
        assert_eq!(
            normalize_codeforces_translation_id("1930A1").unwrap(),
            "1930A1"
        );
        assert!(normalize_codeforces_translation_id("../977A").is_err());
        assert!(normalize_codeforces_translation_id("977A.md").is_err());
        assert!(normalize_codeforces_translation_id("P1000").is_err());
        assert_eq!(
            normalize_oj_translation("atcoder", "abc001_a").unwrap().1,
            "ABC001_A"
        );
        assert_eq!(
            normalize_oj_translation("qoj", " 18920 ").unwrap().1,
            "18920"
        );
        assert_eq!(
            normalize_oj_translation("qoj", "c1096a").unwrap().1,
            "C1096A"
        );
        assert!(normalize_oj_translation("qoj", "../18920").is_err());
        assert_eq!(
            normalize_oj_translation("luogu", " p1000 ").unwrap().1,
            "P1000"
        );
        assert!(normalize_oj_translation("luogu", "../P1000").is_err());
    }

    #[test]
    fn recognizes_supported_source_extensions() {
        assert_eq!(source_language(Path::new("P1000 A+B.cpp")), Some("cpp"));
        assert_eq!(source_language(Path::new("P1000 A+B.py")), Some("python"));
        assert_eq!(source_language(Path::new("P1000 A+B.java")), Some("java"));
        assert_eq!(source_language(Path::new("input.txt")), None);
    }

    #[test]
    fn real_workspace_tree_keeps_empty_folders_and_hides_metadata() {
        let root = temp_test_dir("workspace-tree");
        let folder = root.join("自建题单");
        let empty = root.join("空文件夹");
        fs::create_dir_all(&folder).unwrap();
        fs::create_dir_all(&empty).unwrap();
        fs::write(folder.join("练习.cpp"), "int main() {}\n").unwrap();
        fs::write(folder.join(".acm-meta.json"), "{}").unwrap();
        let entries = collect_workspace_entries(&root);
        assert_eq!(entries.len(), 2);
        let code_folder = entries.iter().find(|item| item.name == "自建题单").unwrap();
        assert_eq!(code_folder.children.len(), 1);
        assert_eq!(code_folder.children[0].language.as_deref(), Some("cpp"));
        assert!(entries
            .iter()
            .any(|item| item.name == "空文件夹" && item.children.is_empty()));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn workspace_path_guard_rejects_targets_outside_root() {
        let root = temp_test_dir("workspace-guard");
        let inside = root.join("inside.cpp");
        fs::write(&inside, "").unwrap();
        assert!(canonical_workspace_target(&root, &inside).is_ok());
        let outside = std::env::temp_dir().join(format!("outside-{}.cpp", std::process::id()));
        fs::write(&outside, "").unwrap();
        assert!(canonical_workspace_target(&root, &outside).is_err());
        let _ = fs::remove_file(outside);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn moving_plain_code_preserves_the_original_test_identity() {
        let root = temp_test_dir("stable-workspace-identity");
        let source = root.join("before.cpp");
        fs::write(&source, "int main() {}\n").unwrap();
        let original = draft_info_for_path(&source).unwrap().problem_id;
        ensure_workspace_bindings(&source).unwrap();
        let destination = root.join("after.cpp");
        fs::rename(&source, &destination).unwrap();
        fs::rename(
            source_metadata_path(&source),
            source_metadata_path(&destination),
        )
        .unwrap();
        assert_eq!(
            draft_info_for_path(&destination).unwrap().problem_id,
            original
        );
        assert_eq!(fs::read_to_string(&destination).unwrap(), "int main() {}\n");
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn bound_code_lookup_is_read_only_and_uses_identity_instead_of_filename() {
        let root = temp_test_dir("bound-code-lookup");
        let folder = root.join("user-folder");
        fs::create_dir(&folder).unwrap();
        let path = folder.join("renamed-by-user.cpp");
        fs::write(&path, "").unwrap();
        write_source_metadata(
            &path,
            &DraftMetadata {
                platform: "luogu".into(),
                problem_id: "P1596".into(),
                title: "Lake Counting".into(),
                file_stem: "old-name".into(),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(
            find_bound_code(&root, "luogu", "P1596", "cpp", &mut 100),
            Some(path.clone())
        );
        assert!(find_bound_code(&root, "luogu", "P1596", "python", &mut 100).is_none());
        assert!(find_bound_code(&root, "codeforces", "P1596", "cpp", &mut 100).is_none());
        assert!(find_bound_code(&root, "luogu", "P1000", "cpp", &mut 100).is_none());
        assert_eq!(fs::read_to_string(&path).unwrap(), "");
        assert_eq!(fs::read_dir(&folder).unwrap().count(), 2);
        let missing = root.join("not-created");
        assert!(find_bound_code(&missing, "luogu", "P1000", "cpp", &mut 100).is_none());
        assert!(!missing.exists());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn folder_move_preserves_oj_and_local_bindings_without_binding_text_files() {
        let root = temp_test_dir("mixed-workspace-bindings");
        let folder = root.join("before");
        fs::create_dir(&folder).unwrap();
        let local = folder.join("local.py");
        let bound = folder.join("bound.cpp");
        let text = folder.join("config.json");
        fs::write(&local, "print('ok')").unwrap();
        fs::write(&bound, "int main() {}").unwrap();
        fs::write(&text, "{}").unwrap();
        let local_id = draft_info_for_path(&local).unwrap().problem_id;
        write_source_metadata(
            &bound,
            &DraftMetadata {
                platform: "luogu".into(),
                problem_id: "P1596".into(),
                title: "Lake Counting".into(),
                file_stem: "bound".into(),
                ..Default::default()
            },
        )
        .unwrap();
        ensure_workspace_bindings(&folder).unwrap();
        assert!(!source_metadata_path(&text).exists());
        let destination = root.join("after");
        fs::rename(&folder, &destination).unwrap();
        assert_eq!(
            draft_info_for_path(&destination.join("local.py"))
                .unwrap()
                .problem_id,
            local_id
        );
        let info = draft_info_for_path(&destination.join("bound.cpp")).unwrap();
        assert_eq!(info.platform, "luogu");
        assert_eq!(info.problem_id, "P1596");
        assert!(!info.unbound);
        let entries = collect_workspace_entries(&destination);
        assert_eq!(entries.len(), 3);
        assert!(entries
            .iter()
            .any(|entry| entry.name == "config.json" && entry.draft.is_none()));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn text_reader_rejects_binary_and_large_files() {
        let root = temp_test_dir("workspace-text");
        let path = root.join("text.txt");
        fs::write(&path, "中文\nUTF-8").unwrap();
        assert_eq!(read_text_file(&path).unwrap(), "中文\nUTF-8");
        fs::write(&path, b"a\0b").unwrap();
        assert!(read_text_file(&path).is_err());
        fs::write(&path, vec![b'a'; 2 * 1024 * 1024 + 1]).unwrap();
        assert!(read_text_file(&path).is_err());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn explorer_can_show_hidden_files_and_generated_output_but_never_binding_metadata() {
        let root = temp_test_dir("workspace-visibility");
        fs::write(root.join(".gitignore"), "*.exe").unwrap();
        fs::write(root.join("main.exe"), "binary").unwrap();
        fs::write(root.join("main.cpp"), "int main() {}").unwrap();
        ensure_workspace_bindings(&root.join("main.cpp")).unwrap();
        fs::write(root.join("solution.exe"), "user binary").unwrap();
        fs::write(root.join("data.in"), "input").unwrap();
        assert_eq!(collect_workspace_entries(&root).len(), 4);
        let visible = collect_workspace_entries_bounded(&root, 0, &mut 10_000, true);
        assert_eq!(visible.len(), 5);
        assert!(visible.iter().any(|entry| entry.name == "solution.exe"));
        assert!(visible.iter().any(|entry| entry.name == ".gitignore"));
        assert!(!visible
            .iter()
            .any(|entry| entry.name.ends_with(".acm-meta.json")));
        let bounded = collect_workspace_entries_bounded(&root, 0, &mut 1, true);
        assert_eq!(bounded.len(), 1);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn flattens_source_and_problem_folders_into_the_day_directory() {
        let root = temp_test_dir("flat-date-layout");
        let old = root
            .join("2026")
            .join("08")
            .join("28")
            .join("luogu")
            .join("P1000 超级玛丽游戏");
        fs::create_dir_all(&old).unwrap();
        fs::write(old.join("P1000 超级玛丽游戏.cpp"), "int main() {}\n").unwrap();
        fs::write(old.join("P1000 超级玛丽游戏.py"), "print('ok')\n").unwrap();
        fs::write(old.join("main.exe"), "generated executable").unwrap();
        fs::write(old.join("debug-input.txt"), "generated input").unwrap();
        fs::write(
            old.join(".acm-meta.json"),
            serde_json::to_vec(&DraftMetadata {
                title: "超级玛丽游戏".into(),
                created_at: 1_777_000_000,
                platform: "luogu".into(),
                problem_id: "P1000".into(),
                file_stem: "P1000 超级玛丽游戏".into(),
                statement_markdown: String::new(),
            })
            .unwrap(),
        )
        .unwrap();
        flatten_workspace_layout(&root).unwrap();
        let day = root.join("2026").join("08").join("28");
        let cpp = day.join("P1000 超级玛丽游戏.cpp");
        let python = day.join("P1000 超级玛丽游戏.py");
        assert!(cpp.exists() && python.exists());
        assert_eq!(read_source_metadata(&cpp).unwrap().problem_id, "P1000");
        assert_eq!(read_source_metadata(&python).unwrap().platform, "luogu");
        assert!(!day.join("luogu").exists());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn flattening_preserves_user_created_empty_folders() {
        let root = temp_test_dir("flat-preserves-custom-folders");
        let custom = root.join("我的草稿").join("待整理");
        fs::create_dir_all(&custom).unwrap();

        flatten_workspace_layout(&root).unwrap();

        assert!(custom.exists());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn explorer_preserves_problem_title_and_original_creation_time() {
        let root = temp_test_dir("draft-metadata");
        let directory = root.join("codeforces").join("1A");
        fs::create_dir_all(&directory).unwrap();
        fs::write(directory.join("main.cpp"), "int main() {}\n").unwrap();
        fs::write(directory.join("acm_python_debugger.py"), "helper").unwrap();
        fs::write(
            directory.join(".acm-meta.json"),
            serde_json::to_vec(&DraftMetadata {
                title: "Theatre Square".into(),
                created_at: 1_700_000_000,
                platform: String::new(),
                problem_id: String::new(),
                file_stem: String::new(),
                statement_markdown: String::new(),
            })
            .unwrap(),
        )
        .unwrap();

        let mut files = Vec::new();
        collect_drafts(&root, &root, &mut files);
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].problem_id, "1A");
        assert_eq!(files[0].title.as_deref(), Some("Theatre Square"));
        assert_eq!(files[0].created_at, 1_700_000_000);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn local_statement_is_loaded_from_the_source_sidecar() {
        let root = temp_test_dir("local-statement");
        let source = root.join("自定义题目.cpp");
        fs::write(&source, "int main() {}\n").unwrap();
        write_source_metadata(
            &source,
            &DraftMetadata {
                title: "自定义题目".into(),
                created_at: 1_700_000_000,
                platform: "local".into(),
                problem_id: "local_test".into(),
                file_stem: "自定义题目".into(),
                statement_markdown:
                    "# 题目\n\n求 $a+b$。\n![图](acm-note-image://123.png#x=24,y=24,w=360)".into(),
            },
        )
        .unwrap();

        let draft = draft_info_for_path(&source).unwrap();
        assert!(draft.unbound);
        assert_eq!(draft.problem_id, "local_test");
        assert_eq!(
            draft.statement_markdown,
            "# 题目\n\n求 $a+b$。\n![图](acm-note-image://123.png#x=24,y=24,w=360)"
        );
        assert!(validate_statement_image_path(&root, &source).is_ok());
        assert!(validate_statement_image_path(&root, &root).is_err());
        let unsupported = root.join("other.txt");
        fs::write(&unsupported, "not a source file").unwrap();
        assert!(validate_statement_image_path(&root, &unsupported).is_err());
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn code_history_supports_snapshots_branches_and_safe_deletion() {
        let mut history = new_code_history();
        commit_code_history(&mut history, "初始解法", "int main() {}".into()).unwrap();
        let main_snapshot = history.branches[0].snapshots[0].id.clone();
        create_code_history_branch(&mut history, "优化", "int main() { return 0; }".into())
            .unwrap();
        assert_eq!(history.active_branch, "优化");
        assert_eq!(history.branches.len(), 2);
        assert!(create_code_history_branch(&mut history, "优化", String::new()).is_err());
        assert!(remove_code_history_branch(&mut history, "优化").is_err());

        history.active_branch = "main".into();
        remove_code_history_branch(&mut history, "优化").unwrap();
        remove_code_history_snapshot(&mut history, "main", &main_snapshot).unwrap();
        assert!(history.branches[0].snapshots.is_empty());
        assert!(remove_code_history_branch(&mut history, "main").is_err());
    }

    #[test]
    fn migrates_legacy_draft_to_real_date_hierarchy_and_named_file() {
        let root = temp_test_dir("draft-layout");
        let legacy = root.join("luogu").join("P1000");
        fs::create_dir_all(&legacy).unwrap();
        fs::write(legacy.join("main.cpp"), "int main() {}\n").unwrap();
        fs::write(
            legacy.join(".acm-meta.json"),
            serde_json::to_vec(&DraftMetadata {
                title: "超级玛丽游戏".into(),
                created_at: 1_700_000_000,
                platform: String::new(),
                problem_id: String::new(),
                file_stem: String::new(),
                statement_markdown: String::new(),
            })
            .unwrap(),
        )
        .unwrap();

        let migrated =
            resolve_draft_path_in_root(&root, "luogu", "P1000", Some("超级玛丽游戏"), "cpp")
                .unwrap();
        assert!(migrated.exists());
        assert_eq!(
            migrated.file_name().and_then(|value| value.to_str()),
            Some("P1000 超级玛丽游戏.cpp")
        );
        let relative: Vec<_> = migrated.strip_prefix(&root).unwrap().components().collect();
        assert_eq!(relative.len(), 4, "应为 年/月/日/代码文件");
        assert!(!legacy.join("main.cpp").exists());

        let reopened = resolve_draft_path_in_root(&root, "luogu", "P1000", None, "cpp").unwrap();
        assert_eq!(reopened, migrated, "再次打开同一道题必须回到原文件");
        let mut files = Vec::new();
        collect_drafts(&root, &root, &mut files);
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].platform, "luogu");
        assert_eq!(files[0].problem_id, "P1000");
        assert_eq!(files[0].title.as_deref(), Some("超级玛丽游戏"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn plan_workspace_uses_name_and_reuses_collisions_without_overwriting_files() {
        let root = temp_test_dir("plan-workspace");
        let folder = ensure_plan_workspace(&root,"user-plan:first","时间序列").unwrap();
        assert_eq!(folder.file_name().unwrap(), "时间序列");
        assert_eq!(ensure_plan_workspace(&root,"user-plan:first","时间序列").unwrap(), folder);
        std::fs::write(folder.join("solution.py"), "user code").unwrap();
        assert_eq!(ensure_plan_workspace(&root,"user-plan:other","时间序列").unwrap(),folder);
        assert_eq!(std::fs::read_to_string(folder.join(".learning-plan-id")).unwrap(),"user-plan:first");
        assert_eq!(matching_workspace(&[folder.to_string_lossy().into_owned()],"时间序列").unwrap(),folder.canonicalize().unwrap());
        let resource_only = root.join("CNN");
        std::fs::create_dir(&resource_only).unwrap();
        std::fs::write(resource_only.join("notes.txt"),"existing resource workspace").unwrap();
        assert_eq!(matching_workspace(&[resource_only.to_string_lossy().into_owned()],"cnn").unwrap(),resource_only.canonicalize().unwrap());
        assert!(!resource_only.join(".learning-plan-id").exists());
        assert!(ensure_plan_workspace(&root,"user-plan:first","../escape").is_err());
        assert_eq!(std::fs::read_to_string(folder.join("solution.py")).unwrap(), "user code");
        let source = ensure_custom_learning_example(&folder,&["模块".into(),"知识点".into()],"starter","assert True",None).unwrap();
        assert!(source.starts_with(&folder));
        assert!(source.parent().unwrap().join("check.py").exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn tutorial_assets_preserve_bytes_and_never_overwrite_or_escape() {
        let root = temp_test_dir("tutorial-asset");
        let bytes = b"BM\0\x01\x02";
        let path = write_tutorial_asset(&root, "图片样例.bmp", bytes).unwrap();
        assert_eq!(std::fs::read(path).unwrap(), bytes);
        assert!(write_tutorial_asset(&root, "图片样例.bmp", b"changed").is_err());
        assert!(write_tutorial_asset(&root, "../outside.py", b"bad").is_err());
        assert!(write_tutorial_asset(&root, "file.exe", b"bad").is_err());
        assert!(write_tutorial_asset(&root, "large.txt", &vec![0; 1024 * 1024 + 1]).is_err());
        std::fs::remove_dir_all(root).unwrap();
    }

}
