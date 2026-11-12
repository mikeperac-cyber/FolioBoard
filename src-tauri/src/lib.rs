#[tauri::command]
fn studio_platform_info() -> serde_json::Value {
    serde_json::json!({
        "app": "Atelier Studio Desktop",
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "stylusSupport": true
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![studio_platform_info])
        .run(tauri::generate_context!())
        .expect("error while running Atelier Tauri desktop application");
}
