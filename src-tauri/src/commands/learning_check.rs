use std::{path::Path, time::Duration};
use serde::Serialize;
use tauri::AppHandle;
use tokio::process::Command;

#[derive(Debug, Serialize)]
pub struct CheckResult { status: String, output: String }

async fn read_sample_output<R: tokio::io::AsyncRead + Unpin>(mut reader: R) -> std::io::Result<String> {
    use tokio::io::AsyncReadExt;
    let mut bytes = Vec::new();
    let mut buffer = [0u8; 4096];
    let mut truncated = false;
    loop {
        let count = reader.read(&mut buffer).await?;
        if count == 0 { break; }
        let keep = count.min(65536usize.saturating_sub(bytes.len()));
        bytes.extend_from_slice(&buffer[..keep]);
        truncated |= keep < count;
    }
    let mut text = String::from_utf8_lossy(&bytes).into_owned();
    if truncated { text.push_str("\n（输出过长，已截断）"); }
    Ok(text)
}

async fn run_sample(code: &str, interpreter: &str, limit: Duration) -> Result<CheckResult, String> {
    if code.trim().is_empty() || code.len() > 65536 { return Err("示例代码不能为空，且不能超过 64 KB。".into()); }
    // Each run owns a new temporary directory. No source file or notebook kernel is retained.
    static SEQUENCE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e| e.to_string())?.as_nanos();
    let directory = std::env::temp_dir().join(format!("ai-helper-tutorial-{}-{stamp}-{}", std::process::id(), SEQUENCE.fetch_add(1, std::sync::atomic::Ordering::Relaxed)));
    std::fs::create_dir(&directory).map_err(|e| e.to_string())?;
    struct SampleDirectory(std::path::PathBuf);
    impl Drop for SampleDirectory { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }
    let _cleanup = SampleDirectory(directory.clone());
    let mut cmd = Command::new(if interpreter.trim().is_empty() { "python" } else { interpreter.trim() });
    cmd.kill_on_drop(true).current_dir(&directory).env("PYTHONIOENCODING", "utf-8")
        .args(["-B", "-u", "-c", "import sys; exec(compile(sys.stdin.buffer.read().decode('utf-8'), '<教程示例>', 'exec'))"]).stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::piped());
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    let mut child = cmd.spawn().map_err(|e| format!("无法启动所选 Python：{e}"))?;
    let mut stdin = child.stdin.take().ok_or("无法传入示例代码")?;
    let stdout = child.stdout.take().ok_or("无法读取运行输出")?;
    let stderr = child.stderr.take().ok_or("无法读取错误输出")?;
    match tokio::time::timeout(limit, async {
        use tokio::io::AsyncWriteExt;
        // Send source through stdin to avoid Windows command-line length limits.
        stdin.write_all(code.as_bytes()).await?;
        drop(stdin);
        Ok::<_, std::io::Error>(
        tokio::join!(child.wait(), read_sample_output(stdout), read_sample_output(stderr))
        )
    }).await {
        Ok(Ok((status, stdout, stderr))) => Ok(CheckResult {
            status: if status.map_err(|e| e.to_string())?.success() { "completed" } else { "failed" }.into(),
            output: format!("{}{}", stdout.map_err(|e| e.to_string())?, stderr.map_err(|e| e.to_string())?),
        }),
        Ok(Err(error)) => {
            let _ = child.kill().await;
            let _ = child.wait().await;
            Err(format!("无法传入示例代码：{error}"))
        }
        Err(_) => {
            let _ = child.kill().await;
            let _ = child.wait().await;
            Ok(CheckResult { status: "error".into(), output: "示例运行超时，已停止。请检查循环或改用代码编辑器运行。".into() })
        }
    }
}

#[tauri::command]
pub async fn run_tutorial_code(code: String, interpreter: String) -> Result<CheckResult, String> {
    run_sample(&code, &interpreter, Duration::from_secs(60)).await
}

// A successful process alone is insufficient: a checker must actually execute
// assertions. This also rejects legacy scripts that only print observations.
const RUN_CHECK: &str = r#"
import ast, importlib.util, pathlib, runpy, sys
check = pathlib.Path(sys.argv[1]).resolve()
tree = ast.parse(check.read_text(encoding='utf-8-sig'), filename=str(check))
lines = {node.lineno for node in ast.walk(tree) if isinstance(node, ast.Assert)}
if not lines:
    print('验证脚本没有断言，不能自动判定答案。')
    sys.exit(80)
executed = set()
def trace(frame, event, arg):
    if frame.f_code.co_filename != str(check):
        return None
    if event == 'line' and frame.f_lineno in lines:
        executed.add(frame.f_lineno)
    return trace
sys.path.insert(0, str(check.parent))
# Always load the saved source, bypassing bytecode left by a recent normal run.
source = check.parent / 'solution.py'
spec = importlib.util.spec_from_file_location('solution', source)
solution = importlib.util.module_from_spec(spec)
sys.modules['solution'] = solution
exec(compile(source.read_text(encoding='utf-8-sig'), str(source), 'exec'), solution.__dict__)
sys.settrace(trace)
try:
    runpy.run_path(str(check), run_name='__main__')
except SystemExit as exit:
    if exit.code not in (None, 0):
        raise
finally:
    sys.settrace(None)
if not executed:
    print('验证脚本没有执行任何断言，请检查脚本入口。')
    sys.exit(80)
print('检查通过')
"#;

async fn run_check(directory: &Path, interpreter: &str) -> CheckResult {
    let mut cmd = Command::new(if interpreter.trim().is_empty() { "python" } else { interpreter.trim() });
    cmd.kill_on_drop(true).current_dir(directory).env("PYTHONIOENCODING", "utf-8")
        .env_remove("PYTHONOPTIMIZE").args(["-B", "-u", "-c", RUN_CHECK])
        .arg(directory.join("check.py"));
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    match tokio::time::timeout(Duration::from_secs(60), cmd.output()).await {
        Ok(Ok(output)) => CheckResult {
            status: if output.status.success() { "passed" } else if output.status.code() == Some(80) { "error" } else { "failed" }.into(),
            output: format!("{}{}", String::from_utf8_lossy(&output.stdout), String::from_utf8_lossy(&output.stderr)),
        },
        Ok(Err(error)) => CheckResult {status:"error".into(), output:format!("无法启动所选 Python：{error}")},
        Err(_) => CheckResult {status:"error".into(), output:"检查超过 60 秒，请检查代码后重试。".into()},
    }
}

#[tauri::command]
pub async fn check_learning_answer(app: AppHandle, path: String, check_code: String, expected_code: String, interpreter: String) -> Result<CheckResult, String> {
    let directory = super::workspace::terminal_directory(&app, Some(&path))?;
    let source = std::fs::canonicalize(&path).map_err(|e| e.to_string())?;
    if source.file_name().and_then(|name| name.to_str()) != Some("solution.py") {
        return Err("请选择题目的 solution.py 检查答案。".into());
    }
    let unchanged = || std::fs::read_to_string(&source).map(|text| text == expected_code).unwrap_or(false);
    if !unchanged() { return Err("代码已发生变化，请保存后重新检查。".into()); }
    let check = directory.join("check.py");
    // Migrate old generated exercises without replacing user-edited checkers.
    if !check.exists() {
        if check_code.trim().is_empty() { return Err("这道题没有自动验证脚本。".into()); }
        use std::io::Write;
        let mut file = std::fs::OpenOptions::new().write(true).create_new(true).open(&check).map_err(|e| e.to_string())?;
        file.write_all(check_code.as_bytes()).map_err(|e| e.to_string())?;
    }
    super::workspace::terminal_directory(&app, check.to_str())?;
    let result = run_check(&directory, &interpreter).await;
    if !unchanged() { return Err("检查期间代码已修改，请重新检查。".into()); }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn tutorial_runs_are_independent_and_bound_output_and_time() {
        let result = run_sample("from pathlib import Path\nprint(Path.cwd())\nPath('scratch.txt').write_text('temporary')\nprint('你好')", "python", Duration::from_secs(10)).await.unwrap();
        assert_eq!(result.status, "completed");
        assert!(result.output.contains("你好"));
        assert!(!Path::new(result.output.lines().next().unwrap()).exists());
        let result = run_sample("print('x' * 100000)", "python", Duration::from_secs(10)).await.unwrap();
        assert!(result.output.contains("已截断"));
        assert!(result.output.len() < 66000);
        let long_code = format!("#{}\nprint('long source')", "a".repeat(40000));
        assert!(run_sample(&long_code, "python", Duration::from_secs(10)).await.unwrap().output.contains("long source"));
        let result = run_sample("raise ValueError('example error')", "python", Duration::from_secs(10)).await.unwrap();
        assert_eq!(result.status, "failed");
        assert!(result.output.contains("ValueError: example error"));
        let result = run_sample("while True: pass", "python", Duration::from_millis(500)).await.unwrap();
        assert_eq!(result.status, "error");
        assert!(result.output.contains("超时"));
        assert!(run_sample("print(1)", "missing-ai-helper-python", Duration::from_secs(1)).await.is_err());
    }
    #[tokio::test]
    async fn checks_actual_assertions_and_reports_errors() {
        let directory = std::env::temp_dir().join(format!("ai-helper-check-{}", std::process::id()));
        std::fs::create_dir_all(&directory).unwrap();
        let interpreter = "python";
        std::fs::write(directory.join("solution.py"), "def answer():\n    return 42\n").unwrap();
        for (script, status) in [
            ("from solution import answer\nassert answer() == 42", "passed"),
            ("from solution import answer\nassert answer() == 0", "failed"),
            ("print('only observations')", "error"),
            ("def unused():\n    assert False", "error"),
            ("import sys\nsys.exit(0)\nassert True", "error"),
            ("raise NotImplementedError('TODO')\nassert True", "failed"),
        ] {
            std::fs::write(directory.join("check.py"), script).unwrap();
            let result = run_check(&directory, interpreter).await;
            assert_eq!(result.status, status, "{}", result.output);
        }
        let result = run_check(&directory, "missing-ai-helper-python").await;
        assert_eq!(result.status, "error");
        std::fs::remove_file(directory.join("solution.py")).unwrap();
        std::fs::remove_file(directory.join("check.py")).unwrap();
        std::fs::remove_dir(&directory).unwrap();
    }
}
