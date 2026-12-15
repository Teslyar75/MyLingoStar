@echo off
chcp 65001 >nul
title Star Typing Mobile - no Docker
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-mobile-nodocker.ps1"
if errorlevel 1 pause
