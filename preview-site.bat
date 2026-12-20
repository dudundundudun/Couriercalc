@echo off
setlocal
chcp 65001 >nul
title Предпросмотр сайта elka.kfs-shop.ru (dist)
cd /d "%~dp0"

where npm >nul 2>&1
if errorlevel 1 (
  echo [Ошибка] Не найден Node.js / npm. Установите Node.js и повторите запуск.
  pause
  exit /b 1
)

if /i "%~1"=="--rebuild" goto do_build
if not exist "dist\index.html" goto do_build
goto start_preview

:do_build
echo Собираем сайт...
call npm run build
if errorlevel 1 (
  echo.
  echo [Ошибка] Сборка завершилась с ошибкой.
  pause
  exit /b 1
)

:start_preview
echo.
echo Запускаю локальный сервер готовой сборки ^(папка dist^)...
echo Браузер откроется автоматически на http://localhost:4322/
echo ВАЖНО: локально живая база PHP не работает — здесь журнал хранится только в браузере.
echo Чтобы остановить сервер, просто закройте это окно или нажмите Ctrl+C.
echo.
call npx astro preview --port 4322 --open
if errorlevel 1 (
  echo.
  echo [Ошибка] Не удалось запустить локальный сервер предпросмотра.
  pause
  exit /b 1
)
endlocal
