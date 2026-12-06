@echo off
REM Photobooth trong cua so thuong (de cai dat / thu nghiem) - van in tu dong qua tram in
REM SITE_URL: xem giai thich trong start.bat
set "SITE_URL="

cd /d "%~dp0.."
if "%SITE_URL%"=="" (
  start "Tram in Photobooth" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tram-in.ps1" -Port 8686
  timeout /t 4 /nobreak >nul
  set "SITE_URL=http://localhost:8686/"
)

set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

start "" "%BROWSER%" --new-window --kiosk-printing --user-data-dir="%LocalAppData%\PhotoboothKiosk" "%SITE_URL%"
