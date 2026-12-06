@echo off
REM ==========================================================
REM  Photobooth tren LAPTOP - che do KIOSK (toan man hinh)
REM  - Bat TRAM IN: bam "In anh" -> may in Epson in ngay, khong hop thoai,
REM    720 dpi, kho A5 ngang.
REM  - Thoat kiosk: Alt+F4. Tat tram in: dong cua so "Tram in Photobooth".
REM
REM  SITE_URL: de trong = dung tram in tren laptop (khuyen dung).
REM  Dien link GitHub Pages neu muon chay ban tren web (khi do in qua trinh duyet):
REM    set "SITE_URL=https://avphung.github.io/photobooth/"
REM ==========================================================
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

start "" "%BROWSER%" --kiosk --kiosk-printing --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required --user-data-dir="%LocalAppData%\PhotoboothKiosk" "%SITE_URL%"
