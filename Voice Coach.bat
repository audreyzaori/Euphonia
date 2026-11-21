@echo off
setlocal
cd /d "%~dp0"
title Voice Coach

rem The editor can leave this set, which makes Electron start as plain Node and crash.
set ELECTRON_RUN_AS_NODE=

rem Dev run: use the bundled ffmpeg and uv (installed per-user) without touching the system PATH.
set "PATH=%~dp0electron\resources\ffmpeg;%USERPROFILE%\.local\bin;%PATH%"

rem Say which commit this window runs, so an old build is easy to spot.
set "VC_REV="
for /f %%i in ('git rev-parse --short HEAD 2^>nul') do set "VC_REV=%%i"
if defined VC_REV title Voice Coach [%VC_REV%]
if defined VC_REV echo Voice Coach from source, commit %VC_REV%

if not exist "dashboard-react\node_modules" (
  echo First run: installing dashboard packages...
  pushd dashboard-react
  call npm install
  if errorlevel 1 goto :fail
  popd
)
if not exist "electron\node_modules" (
  echo First run: installing app packages...
  pushd electron
  call npm install
  if errorlevel 1 goto :fail
  popd
)

echo Building the dashboard...
pushd dashboard-react
rem Always start from an empty bundle so no old file can be served.
if exist dist rmdir /s /q dist
call npm run build
if errorlevel 1 goto :fail
popd

echo Building the app...
pushd electron
call npm run build
if errorlevel 1 goto :fail

echo Starting Voice Coach. Close its window to finish.
echo (The Desktop "Euphonia" shortcut opens the installed copy, not this one.)
call npx electron .
popd
exit /b 0

:fail
echo.
echo Something went wrong, see the messages above.
pause
exit /b 1
