@echo off
chcp 65001 >nul
title Star Typing Mobile - stop
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-mobile-nodocker.ps1"
pause
