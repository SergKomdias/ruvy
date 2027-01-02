@echo off
setlocal
cd /d "%~dp0"
set "missing="
for %%i in (express jsqr qrcode) do if not exist node_modules\%%i\package.json set "missing=1"
if defined missing (
  call npm.cmd ci
  if errorlevel 1 exit /b 1
)
call npm.cmd run build
if errorlevel 1 exit /b 1
set PORT=4174
echo Use a trusted network only. Open the same LAN address printed below on each device.
node server.mjs --lan
pause
