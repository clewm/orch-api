# AI Gateway Build Script
$ErrorActionPreference = "Continue"

# Hardcoded project path
$ProjectRoot = $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  AI Gateway Build Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Project: $ProjectRoot" -ForegroundColor DarkGray
Set-Location $ProjectRoot

# 1. Build frontend
Write-Host "[1/4] Building frontend..." -ForegroundColor Yellow
npm --prefix frontend run build
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Frontend failed" -ForegroundColor Red; exit 1 }
Write-Host "[OK] Frontend built" -ForegroundColor Green

# 2. Build backend
Write-Host ""
Write-Host "[2/4] Building backend..." -ForegroundColor Yellow
npm --prefix backend run build
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Backend failed" -ForegroundColor Red; exit 1 }
Write-Host "[OK] Backend built" -ForegroundColor Green

# 3. Package backend
Write-Host ""
Write-Host "[3/4] Packaging backend..." -ForegroundColor Yellow
$output = "$ProjectRoot\src-tauri\binaries\ai-gateway-backend-x86_64-pc-windows-msvc.exe"
npx pkg "$ProjectRoot\backend\package.json" --output $output
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Package failed" -ForegroundColor Red; exit 1 }
Write-Host "[OK] Backend packaged" -ForegroundColor Green

# 4. Build Tauri
Write-Host ""
Write-Host "[4/4] Building Tauri installer..." -ForegroundColor Yellow
npx tauri build
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Tauri failed" -ForegroundColor Red; exit 1 }

# Done
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Build Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

$installerPath = "$ProjectRoot\src-tauri\target\release\bundle\nsis"
if (Test-Path $installerPath) {
    Write-Host ""
    Write-Host "Installer:" -ForegroundColor White
    Get-ChildItem "$installerPath\*.exe" | Format-Table Name, @{L="Size(MB)";E={[math]::Round($_.Length/1MB,2)}} -AutoSize
}

Write-Host ""
Write-Host "Executables:" -ForegroundColor White
Get-ChildItem "$ProjectRoot\src-tauri\binaries\*.exe" | Format-Table Name, @{L="Size(MB)";E={[math]::Round($_.Length/1MB,2)}} -AutoSize

Write-Host ""
Read-Host "Press Enter to exit"