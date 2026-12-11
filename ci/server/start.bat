@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File install-mods.ps1 || exit /b 1
if not exist "libraries\net\minecraftforge\forge\1.20.1-47.4.10\forge-1.20.1-47.4.10-server.jar" java -jar forge-1.20.1-47.4.10-installer.jar --installServer || exit /b 1
java @user_jvm_args.txt @libraries/net/minecraftforge/forge/1.20.1-47.4.10/win_args.txt nogui %*
pause
