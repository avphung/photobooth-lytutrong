@echo off
REM ==========================================================
REM  TRAM IN: dien thoai chup -> laptop in tu dong (khong hop thoai)
REM  1. Laptop cam may in (Epson) va cung mang Wi-Fi voi dien thoai
REM  2. Chay file nay, giu cua so den mo
REM  3. Dien thoai quet ma QR tren trang ket noi
REM ==========================================================
cd /d "%~dp0.."
start "Tram in Photobooth" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tram-in.ps1" -Port 8686
timeout /t 3 /nobreak >nul
start "" "http://localhost:8686/ket-noi.html"
