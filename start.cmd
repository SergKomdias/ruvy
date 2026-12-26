@echo off
cd /d "%~dp0"
if not exist node_modules\vite\bin\vite.js call npm.cmd ci
if not exist dist\index.html call npm.cmd run build
node node_modules\vite\bin\vite.js preview --host 127.0.0.1 --port 4173 --open
