use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tokio::process::Command;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PythonEnvironment {
    name: String,
    interpreter: String,
    kind: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentDiscovery {
    environments: Vec<PythonEnvironment>,
    conda_executable: Option<String>,
    warnings: Vec<String>,
}

fn command(executable: &str) -> Command {
    let mut cmd = Command::new(executable);
    cmd.kill_on_drop(true);
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    cmd
}

pub fn find_conda(configured: Option<&str>) -> Option<PathBuf> {
    if let Some(value) = configured.filter(|value| !value.trim().is_empty()) {
        return Some(PathBuf::from(value.trim()));
    }
    let mut candidates = Vec::new();
    if let Some(value) = std::env::var_os("CONDA_EXE") { candidates.push(PathBuf::from(value)); }
    if let Some(paths) = std::env::var_os("PATH") {
        for directory in std::env::split_paths(&paths) {
            candidates.push(directory.join(if cfg!(windows) { "conda.exe" } else { "conda" }));
            for ancestor in directory.ancestors().take(4) { candidates.push(ancestor.join("Scripts/conda.exe")); }
        }
    }
    for variable in ["USERPROFILE", "LOCALAPPDATA", "PROGRAMDATA"] {
        if let Some(home) = std::env::var_os(variable) {
            for name in ["miniconda3", "anaconda3", "miniforge3", "mambaforge"] {
                candidates.push(PathBuf::from(&home).join(name).join("Scripts/conda.exe"));
            }
        }
    }
    candidates.into_iter().find(|path| path.is_file())
}

fn add_environment(environments: &mut Vec<PythonEnvironment>, interpreter: PathBuf, name: String, kind: &str) {
    if !interpreter.is_file() { return; }
    let text = interpreter.to_string_lossy().into_owned();
    if environments.iter().any(|env| env.interpreter.eq_ignore_ascii_case(&text)) { return; }
    environments.push(PythonEnvironment { name, interpreter: text, kind: kind.into() });
}

#[tauri::command]
pub async fn discover_python_environments(conda_executable: Option<String>, project_path: Option<String>, interpreter: Option<String>) -> Result<EnvironmentDiscovery, String> {
    let conda = find_conda(conda_executable.as_deref());
    let mut environments = Vec::new();
    let mut warnings = Vec::new();
    if let Some(path) = interpreter.filter(|value| !value.trim().is_empty()) {
        add_environment(&mut environments, PathBuf::from(path), "当前解释器".into(), "custom");
    }
    if let Some(project) = project_path {
        let path = PathBuf::from(project);
        let root = if path.is_file() { path.parent().unwrap_or(&path) } else { &path };
        for name in [".venv", "venv"] {
            add_environment(&mut environments, root.join(name).join(if cfg!(windows) { "Scripts/python.exe" } else { "bin/python" }), format!("项目 {name}"), "venv");
        }
    }
    if let Some(paths) = std::env::var_os("PATH") {
        for directory in std::env::split_paths(&paths) {
            // WindowsApps entries are app-execution aliases rather than installed runtimes.
            if directory.to_string_lossy().contains("WindowsApps") { continue; }
            add_environment(&mut environments, directory.join(if cfg!(windows) { "python.exe" } else { "python3" }), "系统 Python".into(), "system");
        }
    }
    if let Some(ref executable) = conda {
        let result = tokio::time::timeout(Duration::from_secs(20), command(&executable.to_string_lossy()).args(["env", "list", "--json"]).output()).await;
        match result {
            Ok(Ok(output)) if output.status.success() => {
                let parsed: serde_json::Value = serde_json::from_slice(&output.stdout).map_err(|_| "Conda 返回了无效的环境列表，请检查 Conda 路径".to_string())?;
                if let Some(prefixes) = parsed.get("envs").and_then(|value| value.as_array()) {
                    for prefix in prefixes.iter().filter_map(|value| value.as_str()) {
                        let root = Path::new(prefix);
                        let name = root.file_name().unwrap_or_default().to_string_lossy();
                        add_environment(&mut environments, root.join(if cfg!(windows) { "python.exe" } else { "bin/python" }), format!("Conda · {name}"), "conda");
                    }
                }
            }
            Ok(Ok(_)) => warnings.push("Conda 环境读取失败，请检查 Conda 可执行文件；仍可手动选择 Python。".into()),
            Ok(Err(error)) => warnings.push(format!("无法启动 Conda：{error}")),
            Err(_) => warnings.push("Conda 环境发现超时；仍可手动选择 Python。".into()),
        }
    } else { warnings.push("未找到 Conda，可手动指定 conda.exe；也可直接选择 Python。".into()); }
    Ok(EnvironmentDiscovery { environments, conda_executable: conda.map(|path| path.to_string_lossy().into_owned()), warnings })
}

#[tauri::command]
pub async fn inspect_python_environment(interpreter: String) -> Result<serde_json::Value, String> {
    let selected = if interpreter.trim().is_empty() { "python" } else { interpreter.trim() };
    let output = tokio::time::timeout(Duration::from_secs(15), command(selected).args(["-c", "import sys,json,importlib.util; print(json.dumps({'version':sys.version.split()[0],'executable':sys.executable,'prefix':sys.prefix,'torchAvailable':importlib.util.find_spec('torch') is not None}))"]).output()).await
        .map_err(|_| "解释器检查超时".to_string())?.map_err(|error| format!("无法运行解释器：{error}"))?;
    if !output.status.success() { return Err("解释器启动失败，请选择有效的 Python 可执行文件".into()); }
    serde_json::from_slice(&output.stdout).map_err(|_| "解释器返回了无效结果".into())
}

fn ps_quote(text: &str) -> String { format!("'{}'", text.replace('\'', "''")) }

/// Initialize only this terminal; never change the user's PowerShell profile.
pub fn terminal_bootstrap(interpreter: Option<&str>, configured_conda: Option<&str>) -> Result<String, String> {
    #[cfg(not(windows))]
    { let _ = (interpreter, configured_conda); return Ok(String::new()); }
    #[cfg(windows)]
    {
        let conda = find_conda(configured_conda);
        let mut script = String::new();
        if let Some(ref executable) = conda {
            if !executable.is_file() { return Err("Conda 可执行文件不存在，请重新选择".into()); }
            script.push_str(&format!("(& {} 'shell.powershell' 'hook') | Out-String | Invoke-Expression; ", ps_quote(&executable.to_string_lossy())));
        }
        if let Some(selected) = interpreter.filter(|value| !value.trim().is_empty()) {
            let python = Path::new(selected);
            if !python.is_file() { return Err("所选 Python 解释器不存在，请重新选择".into()); }
            if let Some(directory) = python.parent() {
                if directory.join("conda-meta").is_dir() {
                    if conda.is_none() { return Err("此解释器属于 Conda 环境，请先配置 conda.exe".into()); }
                    script.push_str(&format!("conda activate {}; ", ps_quote(&directory.to_string_lossy())));
                } else if directory.parent().is_some_and(|root| root.join("pyvenv.cfg").is_file()) {
                    let activate = directory.join("Activate.ps1");
                    script.push_str(&format!(". {}; ", ps_quote(&activate.to_string_lossy())));
                } else {
                    script.push_str(&format!("$env:PATH = {} + [IO.Path]::PathSeparator + $env:PATH; ", ps_quote(&directory.to_string_lossy())));
                }
            }
        }
        if !script.is_empty() { script.push('\r'); }
        Ok(script)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    #[ignore = "requires a local Conda installation"]
    async fn local_conda_discovery_and_terminal_activation() {
        let result = discover_python_environments(None, None, None).await.unwrap();
        let conda = result.conda_executable.expect("Conda must be installed for this integration test");
        let environment = result.environments.iter().find(|env| env.kind == "conda").expect("Conda Python environment");
        let inspection = inspect_python_environment(environment.interpreter.clone()).await.unwrap();
        assert!(inspection["executable"].as_str().unwrap().eq_ignore_ascii_case(&environment.interpreter));
        #[cfg(windows)]
        {
            let mut script = terminal_bootstrap(Some(&environment.interpreter), Some(&conda)).unwrap();
            script.push_str("python -c \"import sys; print('SELECTED_PYTHON=' + sys.executable)\"");
            let output = command("powershell.exe").args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &script]).output().await.unwrap();
            assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
            assert!(String::from_utf8_lossy(&output.stdout).to_lowercase().contains(&format!("selected_python={}", environment.interpreter.to_lowercase())));
        }
    }
    #[test]
    fn quotes_environment_paths_without_expanding_shell_code() {
        assert_eq!(ps_quote("F:/it's $x;环境"), "'F:/it''s $x;环境'");
    }
    #[test]
    fn explicit_missing_conda_is_not_replaced_by_another_installation() {
        assert_eq!(find_conda(Some("missing-conda.exe")), Some(PathBuf::from("missing-conda.exe")));
    }
    #[test]
    fn discovers_only_existing_interpreters_and_deduplicates_paths() {
        let path = std::env::current_exe().unwrap();
        let mut envs = Vec::new();
        add_environment(&mut envs, path.clone(), "custom".into(), "custom");
        add_environment(&mut envs, path, "system".into(), "system");
        add_environment(&mut envs, PathBuf::from("missing-python.exe"), "missing".into(), "custom");
        assert_eq!(envs.len(), 1);
    }
}
