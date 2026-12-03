@echo off
chcp 65001 >nul
title Wizarding World RPG
cd /d "%~dp0"
echo.
echo  Wizarding World RPG - versao independente (fora do Claude)
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo  O Node.js nao foi encontrado. Instale a versao LTS em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo  Primeira execucao: instalando dependencias. Isso leva alguns minutos e so acontece uma vez.
  call npm install
  if errorlevel 1 (
    echo  Falha no npm install. Veja a mensagem acima.
    pause
    exit /b 1
  )
)
echo  Abrindo o jogo em http://localhost:5173 no navegador padrao.
echo  Use o Chrome ou o Edge. Para encerrar, feche esta janela ou pressione Ctrl+C.
echo.
call npm run local
pause
