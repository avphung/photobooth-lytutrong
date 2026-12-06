@echo off
REM ==========================================================
REM  Cho dien thoai ket noi toi TRAM IN (cong 8686) - chay 1 lan.
REM  Windows se hoi quyen Quan tri (UAC): chon Yes / Co.
REM  Viec lam:
REM   1. Xoa cac quy tac tuong lua dang CHAN PowerShell (tao ra khi
REM      tung bam Huy luc Windows hoi) - chung chan tram in.
REM   2. Mo DUY NHAT cong TCP 8686 (cong cua tram in) cho ket noi vao.
REM  Go bo sau su kien: chay lai file nay voi tham so  go
REM      mo-tuong-lua.bat go
REM ==========================================================
net session >nul 2>&1
if errorlevel 1 (
  if "%1"=="" (
    powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath '%~f0'"
  ) else (
    powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath '%~f0' -ArgumentList '%1'"
  )
  exit /b
)
if /i "%1"=="go" (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetFirewallRule -DisplayName 'Photobooth tram in (8686)' -ErrorAction SilentlyContinue | Remove-NetFirewallRule; Write-Host 'Da dong cong 8686.'"
  pause
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$b = Get-NetFirewallRule -Direction Inbound -Action Block -ErrorAction SilentlyContinue | Where-Object { ($_ | Get-NetFirewallApplicationFilter).Program -match 'powershell\.exe' };" ^
  "if ($b) { $b | Remove-NetFirewallRule; Write-Host ('Da xoa ' + @($b).Count + ' quy tac chan PowerShell.') };" ^
  "Get-NetFirewallRule -DisplayName 'Photobooth tram in (8686)' -ErrorAction SilentlyContinue | Remove-NetFirewallRule;" ^
  "New-NetFirewallRule -DisplayName 'Photobooth tram in (8686)' -Direction Inbound -Protocol TCP -LocalPort 8686 -Action Allow -Profile Any | Out-Null;" ^
  "Write-Host 'Da mo cong 8686 cho tram in. Dien thoai da co the ket noi.'"
pause
