@echo off
setlocal
cd /d "%~dp0"
title Voice Coach

rem The editor can leave this set, which makes Electron start as plain Node and crash.
set ELECTRON_RUN_AS_NODE=

rem Dev run: use the bundled ffmpeg and uv (installed per-user) without touching the system PATH.
set "PATH=%~dp0electron\resources\ffmpeg;%USERPROFILE%\.local\bin;%PATH%"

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
call npm run build
if errorlevel 1 goto :fail
popd

echo Building the app...
pushd electron
call npm run build
if errorlevel 1 goto :fail

echo Starting Voice Coach. Close its window to finish.
call npx electron .
popd
exit /b 0

:fail
echo.
echo Something went wrong, see the messages above.
pause
exit /b 1
