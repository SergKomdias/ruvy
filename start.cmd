@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\express\package.json (
  call npm.cmd ci
  if errorlevel 1 exit /b 1
)
call npm.cmd run build
if errorlevel 1 exit /b 1
node node_modules\vite\bin\vite.js preview --host 127.0.0.1 --port 4175 --strictPort --open
