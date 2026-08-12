@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title CitizenZ OS 本机数据同步

echo.
echo CitizenZ OS 正在同步本机数据...
echo 只处理新增或修改的文章，请勿关闭此窗口。
echo.

call npm run snapshot
if errorlevel 1 (
  echo.
  echo 同步失败。请保留此窗口并把错误信息发给 Codex。
  echo.
  pause
  exit /b 1
)

echo.
echo 同步完成。请刷新 http://localhost:3000 查看最新数据。
echo.
pause
