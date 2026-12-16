@echo off
setlocal
pushd "%~dp0" || exit /b 1
title Hanzi Studio - Cai dat va tao EXE
echo Hanzi Studio - Dang tu dong chuan bi ung dung. Vui long khong dong cua so.
set "ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe" set "ps=%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
"%ps%" -NoProfile -ExecutionPolicy Bypass -File ".\windows\build.ps1"
set "result=%errorlevel%"
if not "%result%"=="0" echo Khong the hoan tat. Hay giai nen toan bo thu muc va kiem tra thong bao phia tren.
popd
pause
exit /b %result%
