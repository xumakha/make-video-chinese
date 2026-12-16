@echo off
setlocal
pushd "%~dp0"
echo Building Hanzi Studio for Windows x64...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\windows\build.ps1"
set "result=%errorlevel%"
if not "%result%"=="0" echo Build failed. Check the error above.
popd
pause
exit /b %result%
