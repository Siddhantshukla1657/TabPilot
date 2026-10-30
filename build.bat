@echo off
setlocal enabledelayedexpansion

title TabPilot Build Script

echo ============================================================
echo  TabPilot -- Full Production Build
echo ============================================================
echo.

:: Move to the project root (same directory as this script)
cd /d "%~dp0"

:: ── Step 1: Verify Node / npm ────────────────────────────────
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found. Install Node.js from https://nodejs.org and try again.
    exit /b 1
)

:: ── Step 2: Install / update dependencies ───────────────────
echo [1/6] Installing dependencies...
call npm install --prefer-offline
if errorlevel 1 (
    echo [ERROR] npm install failed.
    exit /b 1
)
echo.

:: ── Step 3: Type-check ──────────────────────────────────────
echo [2/6] Running TypeScript type-check...
call npm run compile
if errorlevel 1 (
    echo [ERROR] TypeScript compilation failed. Fix the errors above and retry.
    exit /b 1
)
echo.

:: ── Step 4: Unit tests ──────────────────────────────────────
echo [3/6] Running unit tests...
call npm test
if errorlevel 1 (
    echo [ERROR] One or more unit tests failed.
    exit /b 1
)
echo.

:: ── Step 5: Chrome MV3 build + zip ──────────────────────────
echo [4/6] Building Chrome MV3 extension...
call npm run build
if errorlevel 1 (
    echo [ERROR] Chrome build failed.
    exit /b 1
)
echo.

echo [4/6] Zipping Chrome extension...
call npm run zip
if errorlevel 1 (
    echo [ERROR] Chrome zip failed.
    exit /b 1
)
echo.

:: ── Step 6: Firefox MV3 build ───────────────────────────────
echo [5/6] Building Firefox MV3 extension...
call npm run build:firefox
if errorlevel 1 (
    echo [ERROR] Firefox build failed.
    exit /b 1
)
echo.

:: ── Step 7: Firefox zip + XPI ───────────────────────────────
echo [6/6] Packaging Firefox ZIP and XPI...
call npm run build:xpi
if errorlevel 1 (
    echo [ERROR] Firefox XPI build failed.
    exit /b 1
)
echo.

:: ── Summary ─────────────────────────────────────────────────
echo ============================================================
echo  Build complete! Output files:
echo ============================================================
echo.

if exist ".output\tabpilot-0.1.0-chrome.zip"  (
    for %%F in (".output\tabpilot-0.1.0-chrome.zip")  do echo   Chrome ZIP : %%~nxF  ^(%%~zF bytes^)
)
if exist ".output\tabpilot-0.1.0-firefox.zip" (
    for %%F in (".output\tabpilot-0.1.0-firefox.zip") do echo   Firefox ZIP: %%~nxF  ^(%%~zF bytes^)
)
if exist ".output\tabpilot-0.1.0.xpi"         (
    for %%F in (".output\tabpilot-0.1.0.xpi")         do echo   Firefox XPI: %%~nxF  ^(%%~zF bytes^)
)
if exist ".output\tabpilot-0.1.0-sources.zip" (
    for %%F in (".output\tabpilot-0.1.0-sources.zip") do echo   Sources    : %%~nxF  ^(%%~zF bytes^)
)
echo.
echo   Load unpacked (Chrome): .output\chrome-mv3\
echo   Load unpacked (Firefox): .output\firefox-mv3\
echo.

endlocal
pause

