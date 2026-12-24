@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Klitynka owner
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
if not exist data\klitynka.db (
  echo First run START-WINDOWS.bat, then this file.
  pause
  exit /b 1
)
node --disable-warning=ExperimentalWarning server/owner-cli.js
pause
