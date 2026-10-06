@echo off
setlocal
title AI Helper Launcher
cd /d "%~dp0"

echo ========================================
echo          AI Helper Launcher
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 goto missing_node
where npm >nul 2>nul
if errorlevel 1 goto missing_npm

if exist "node_modules\" goto start_app
echo [1/2] Installing dependencies for the first run...
call npm install
if errorlevel 1 goto install_failed

:start_app
echo [1/2] Dependencies are ready.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\prepare-dev.ps1"
if errorlevel 2 goto already_running
if errorlevel 1 goto failed
echo [2/2] Starting AI Helper...
echo.
call npm run tauri dev
if errorlevel 1 goto start_failed
goto finished

:missing_node
echo [ERROR] Node.js was not found.
echo Install Node.js LTS from https://nodejs.org/ and try again.
goto failed

:missing_npm
echo [ERROR] npm was not found. Reinstall Node.js LTS and try again.
goto failed

:install_failed
echo.
echo [ERROR] npm install failed. Review the messages above.
goto failed

:start_failed
echo.
echo [ERROR] AI Helper failed to start. Review the messages above.
goto failed

:already_running
echo.
echo No new instance was started. Your existing AI Helper window is ready.
goto keep_open

:finished
echo.
echo AI Helper has stopped.
goto keep_open

:failed
echo.
echo The launcher will stay open so you can read the error.

:keep_open
echo Press any key to close this window.
pause >nul
endlocal
