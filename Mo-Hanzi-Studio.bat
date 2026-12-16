@echo off
setlocal
pushd "%~dp0" || exit /b 1
call ".\Build-EXE.bat" -Open
set "result=%errorlevel%"
popd
exit /b %result%
