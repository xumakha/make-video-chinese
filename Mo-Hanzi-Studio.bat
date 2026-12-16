@echo off
cd /d "%~dp0"
set "PATH=%CD%\runtime;%PATH%"
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:3765/"
node server.cjs
pause
