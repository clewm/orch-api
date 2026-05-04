// Tauri v2 entry. Spawns the NestJS backend as a child process on startup
// so the .exe is double-click runnable with no external Node install required.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;
use std::os::windows::process::CommandExt;

const CREATE_NO_WINDOW: u32 = 0x08000000;
const DETACHED_PROCESS: u32 = 0x00000008;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_http::init())
        .setup(|_app| {
            // Get the directory where the exe lives (works both in dev and release)
            let exe_dir = std::env::current_exe()
                .ok()
                .and_then(|p| p.parent().map(|p| p.to_path_buf()))
                .unwrap_or_default();

            // Try several possible names for the sidecar binary
            let candidates = [
                // Same directory as the Tauri exe
                exe_dir.join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
                exe_dir.join("ai-gateway-backend.exe"),
                // Binaries subdirectory (for development builds)
                exe_dir.join("binaries").join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
                // Parent's binaries subdirectory (when running from target/release/)
                exe_dir.join("..").join("binaries").join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
                // Direct backend exe in release folder
                exe_dir.join("orchapi.exe").parent().unwrap().join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
            ];

            let sidecar_path = candidates
                .iter()
                .find(|p| p.exists())
                .cloned();

            if let Some(path) = sidecar_path {
                // Launch without console window
                Command::new(&path)
                    .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
                    .spawn()
                    .ok();
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}