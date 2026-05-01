// Tauri v2 entry. Spawns the NestJS backend as a child process on startup
// so the .exe is double-click runnable with no external Node install required.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|_app| {
            // Get the directory where the exe lives (works both in dev and release)
            let exe_dir = std::env::current_exe()
                .ok()
                .and_then(|p| p.parent().map(|p| p.to_path_buf()))
                .unwrap_or_default();

            // Try several possible names for the sidecar binary
            let candidates = [
                exe_dir.join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
                exe_dir.join("ai-gateway-backend.exe"),
                exe_dir.join("binaries").join("ai-gateway-backend-x86_64-pc-windows-msvc.exe"),
            ];

            let sidecar_path = candidates
                .iter()
                .find(|p| p.exists())
                .cloned();

            if let Some(path) = sidecar_path {
                println!("[AI-Gateway] launching sidecar: {:?}", path);
                if let Ok(child) = Command::new(&path)
                    .spawn()
                {
                    println!("[AI-Gateway] sidecar started (pid={})", child.id());
                    // Drop the handle so the child isn't killed when this process exits
                    std::mem::forget(child);
                } else {
                    eprintln!("[AI-Gateway] failed to start sidecar at {:?}", path);
                }
            } else {
                eprintln!(
                    "[AI-Gateway] sidecar binary not found, checked:\n{:?}",
                    candidates
                );
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}