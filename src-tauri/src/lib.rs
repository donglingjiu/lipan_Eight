// lib.rs —— Tauri 2 应用入口
// P1-B：清理脚手架残留的 greet 示例命令（前端从未调用）
// 插件清单：store（持久化预留）/ http（桌面端流式 AI 基础设施）/ opener（外链）
// 托盘常驻（P1-B/P2 完整版）将在此追加 .setup() 与 tray-icon feature
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}