@echo off
REM Restores the PM2 process list saved by `pm2 save`.
REM
REM `pm2 startup` only supports systemd/upstart/launchd, so on Windows a logon Scheduled
REM Task runs this instead. Register it with:
REM
REM   schtasks /Create /TN "PM2 resurrect (AURA)" /TR "\"%~f0\"" /SC ONLOGON /F
REM
REM Remove it with:
REM
REM   schtasks /Delete /TN "PM2 resurrect (AURA)" /F

call pm2 resurrect
exit /b 0
