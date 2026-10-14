use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MentorSelection {
    text: String,
    source_label: String,
    source_message: String,
    context: String,
}
#[derive(Default)]
pub struct MentorWindowState(Mutex<Option<MentorSelection>>);

fn validate(selection: &MentorSelection) -> Result<(), String> {
    if selection.text.trim().is_empty() || selection.text.len() > 32000
        || selection.source_label.len() > 1200 || selection.source_message.len() > 96000 || selection.context.len() > 160000 {
        return Err("选中的内容为空或过长。".into());
    }
    Ok(())
}
#[tauri::command]
pub async fn open_mentor_explanation(app: AppHandle, state: State<'_, MentorWindowState>, selection: MentorSelection) -> Result<(), String> {
    validate(&selection)?;
    *state.0.lock().map_err(|e| e.to_string())? = Some(selection.clone());
    if let Some(window) = app.get_webview_window("mentor-explanation") {
        window.emit("mentor-explanation-selection", selection).map_err(|e| e.to_string())?;
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    } else {
        WebviewWindowBuilder::new(&app, "mentor-explanation", WebviewUrl::App("index.html#mentor-explanation".into()))
            .title("术语解释 · AI 科研导师").inner_size(460.0, 520.0).min_inner_size(320.0, 280.0)
            .position(80.0, 60.0).resizable(true).always_on_top(true).build().map_err(|e| e.to_string())?;
    }
    Ok(())
}
#[tauri::command]
pub fn get_mentor_explanation(state: State<'_, MentorWindowState>) -> Result<Option<MentorSelection>, String> {
    Ok(state.0.lock().map_err(|e| e.to_string())?.clone())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_selection_before_opening_window() {
        let mut item = MentorSelection { text: "卷积核".into(), source_label: "卷积".into(), source_message: "参考文本".into(), context: "{}".into() };
        assert!(validate(&item).is_ok());
        item.text = " ".into(); assert!(validate(&item).is_err());
        item.text = "x".repeat(32001); assert!(validate(&item).is_err());
    }
}
