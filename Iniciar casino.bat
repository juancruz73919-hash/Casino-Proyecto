@echo off
rem Abre el casino con doble clic: compila el proyecto y arranca el servidor.
setlocal EnableExtensions
title Casino
cd /d "%~dp0"

if not exist "src\main\java\com\casino\web\Servidor.java" goto :sinproyecto
if not exist "frontend\index.html" goto :sinproyecto

set "JDK="
if defined JAVA_HOME call :probar "%JAVA_HOME%"
for /f "delims=" %%J in ('where javac.exe 2^>nul') do call :probar "%%~dpJ.."
call :buscar "%ProgramFiles%\Java"
call :buscar "%ProgramFiles%\Eclipse Adoptium"
call :buscar "%ProgramFiles%\Microsoft"
call :buscar "%ProgramFiles%\Amazon Corretto"
call :buscar "%ProgramFiles%\Zulu"
call :buscar "%ProgramFiles%\BellSoft"
call :buscar "%USERPROFILE%\.jdks"
if not defined JDK goto :sinjava

echo Preparando el casino...
if exist "target\casino" rmdir /s /q "target\casino"
mkdir "target\casino"
"%JDK%\bin\javac.exe" -encoding UTF-8 --release 17 -d "target\casino" -sourcepath "src\main\java" "src\main\java\com\casino\web\Servidor.java"
if errorlevel 1 goto :errorcodigo

"%JDK%\bin\java.exe" -cp "target\casino" com.casino.web.Servidor "frontend"
echo.
echo El casino se ha cerrado.
pause
exit /b

:buscar
if defined JDK exit /b
if not exist "%~1" exit /b
for /f "delims=" %%D in ('dir /b /ad "%~1" 2^>nul') do call :probar "%~1\%%D"
exit /b

:probar
if defined JDK exit /b
if not exist "%~1\bin\javac.exe" exit /b
"%~1\bin\javac.exe" --release 17 -version >nul 2>nul
if not errorlevel 1 set "JDK=%~1"
exit /b

:sinproyecto
echo Este archivo debe estar en la carpeta del proyecto, junto a pom.xml, src y frontend.
pause
exit /b 1

:sinjava
echo No encuentro un JDK de Java 17 o mas nuevo.
echo Descargalo de https://adoptium.net, instalalo y vuelve a abrir este archivo.
pause
exit /b 1

:errorcodigo
echo.
echo El codigo tiene un error y no se pudo compilar. Copia el texto de arriba para revisarlo.
pause
exit /b 1
