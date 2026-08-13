@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title CitizenZ OS 本机自动同步

echo.
echo CitizenZ OS 本机自动同步正在启动...
echo 保持此窗口开启；关闭窗口或按 Ctrl+C 即可停止。
echo 本机数据只会写入网站本地快照，不会自动上传或部署。
echo.

call npm run snapshot:watch
if errorlevel 1 (
  echo.
  echo 自动同步异常停止。请保留此窗口并把错误信息发给 Codex。
  echo.
  pause
  exit /b 1
)
