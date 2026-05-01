# sidecar binaries

Tauri expects a Windows binary named with the host triple suffix, e.g.:

    ai-gateway-backend-x86_64-pc-windows-msvc.exe

Build steps from repo root:

    cd backend
    npm install
    npm run build
    npx pkg . --targets node18-win-x64 --output ../src-tauri/binaries/ai-gateway-backend-x86_64-pc-windows-msvc.exe

Then `npm run tauri:build` from the repo root produces the installer.

For dev runs (`npm run tauri:dev`) a sidecar is still required — either build it once
with the command above, or run `npm --prefix backend run start:dev` in another terminal
and temporarily comment out the `setup` block in `src-tauri/src/main.rs`.
