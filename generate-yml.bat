@echo off
echo Generating latest.yml for GitHub release...
echo.

powershell -ExecutionPolicy Bypass -File "generate-latest-yml.ps1"

echo.
pause
