@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "REPO_URL=https://github.com/khanhtruongnguyen/Timer.git"
set "BRANCH=main"

echo ============================================
echo   Push Timer len GitHub
echo   Repo: %REPO_URL%
echo ============================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [LOI] Chua cai dat Git. Vui long tai tai https://git-scm.com/downloads
    pause
    exit /b 1
)

if not exist ".git" (
    echo [1/4] Khoi tao Git repository...
    git init
    if errorlevel 1 goto :error
)

rem Don dep trang thai rebase/merge bi treo (khong cham vao file code)
if exist ".git\rebase-merge" rmdir /s /q ".git\rebase-merge"
if exist ".git\rebase-apply" rmdir /s /q ".git\rebase-apply"
if exist ".git\MERGE_HEAD" del /f /q ".git\MERGE_HEAD"
if exist ".git\CHERRY_PICK_HEAD" del /f /q ".git\CHERRY_PICK_HEAD"

rem Chi chuyen ve nhanh main khi chua o tren nhanh main (tranh loi cannot force update)
set "CUR_BRANCH="
for /f "delims=" %%b in ('git symbolic-ref --short -q HEAD 2^>nul') do set "CUR_BRANCH=%%b"
if /i not "%CUR_BRANCH%"=="%BRANCH%" (
    git rev-parse --verify HEAD >nul 2>&1
    if not errorlevel 1 (
        git branch -f %BRANCH% HEAD
        if errorlevel 1 goto :error
    )
    git symbolic-ref HEAD refs/heads/%BRANCH%
    if errorlevel 1 goto :error
    git reset >nul 2>&1
)

git config user.name "khanhtruongnguyen"
git config user.email "khanhtruongbs@gmail.com"
git config core.safecrlf false

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo [2/4] Them remote origin...
    git remote add origin "%REPO_URL%"
) else (
    echo [2/4] Cap nhat remote origin...
    git remote set-url origin "%REPO_URL%"
)

echo.
echo [3/4] Kiem tra file va commit...
findstr /c:"<<<<<<<" index.html styles.css app.js >nul 2>&1
if not errorlevel 1 (
    echo [LOI] Van con dau conflict trong code! Chua push de tranh hong repo.
    pause
    exit /b 1
)

git add -A
if errorlevel 1 goto :error

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Update Timer webapp"
    if errorlevel 1 goto :error
) else (
    echo [INFO] Khong co thay doi moi de commit.
)

echo.
echo [4/4] Dang push len GitHub (%BRANCH%)...
git push -u origin %BRANCH% --force
if errorlevel 1 goto :error

echo.
echo [THANH CONG] Da push sach se len https://github.com/khanhtruongnguyen/Timer
echo.
pause
exit /b 0

:error
echo.
echo [LOI] Co loi xay ra khi thuc hien thao tac Git (xem dong thong bao o tren).
pause
exit /b 1
