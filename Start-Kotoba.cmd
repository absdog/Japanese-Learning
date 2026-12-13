@echo off
setlocal
cd /d "%~dp0"
set "ELECTRON_RUN_AS_NODE="
if exist "release\win-unpacked\Kotoba.exe" (
  start "" "release\win-unpacked\Kotoba.exe"
  exit /b
)
if exist "node_modules\electron\dist\electron.exe" (
  if exist "dist\index.html" (
    start "" "node_modules\electron\dist\electron.exe" .
    exit /b
  )
)
echo Please install dependencies and build first:
echo npm install
echo npm run build
echo npm start
pause
