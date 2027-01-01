@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 manager.py --check-ssl
) else (
  python manager.py --check-ssl
)
pause
