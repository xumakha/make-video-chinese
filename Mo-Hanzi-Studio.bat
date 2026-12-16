@echo off
cd /d "%~dp0"
if not exist "Hanzi Studio.exe" call Build-EXE.bat
if exist "Hanzi Studio.exe" start "" "Hanzi Studio.exe"
