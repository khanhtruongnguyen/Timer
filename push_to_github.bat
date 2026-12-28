@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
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
    echo [LOI] Chua cai dat Git. Vui long tai tai: https://git-scm.com/downloads
    pause
    exit /b 1
)

if exist ".git\index.lock" (
    echo [CANH BAO] Phat hien file khoa .git\index.lock ^(co the lan push truoc bi tat ngang^).
    set /p "DEL_LOCK=Xoa file khoa nay de tiep tuc? (Y/N): "
    if /i "!DEL_LOCK!"=="Y" (
        del /f /q ".git\index.lock"
    ) else (
        echo [HUY] Da dung lai de tranh xung dot Git.
        pause
        exit /b 1
    )
)

if not exist ".git" (
    echo [1/5] Khoi tao Git repository...
    git init -b %BRANCH%
    if errorlevel 1 goto :error
) else (
    echo [1/5] Kiem tra trang thai repository...
    if exist ".git\rebase-merge" git rebase --abort >nul 2>&1
    if exist ".git\rebase-apply" git rebase --abort >nul 2>&1
    if exist ".git\MERGE_HEAD" git merge --abort >nul 2>&1
    if exist ".git\CHERRY_PICK_HEAD" git cherry-pick --abort >nul 2>&1
)

set "CUR_BRANCH="
for /f "delims=" %%b in ('git symbolic-ref --short -q HEAD 2^>nul') do set "CUR_BRANCH=%%b"
if /i not "!CUR_BRANCH!"=="%BRANCH%" (
    git show-ref --verify --quiet "refs/heads/%BRANCH%"
    if errorlevel 1 (
        git checkout -b %BRANCH%
    ) else (
        git checkout %BRANCH%
    )
    if errorlevel 1 goto :error
)

git config user.name "khanhtruongnguyen"
git config user.email "khanhtruongbs@gmail.com"
git config core.safecrlf false
git config core.autocrlf true

echo [2/5] Kiem tra remote origin...
git remote get-url origin >nul 2>&1
if errorlevel 1 (
    git remote add origin "%REPO_URL%"
) else (
    git remote set-url origin "%REPO_URL%"
)
if errorlevel 1 goto :error

echo [3/5] Kiem tra conflict trong code...
for %%f in (index.html styles.css app.js) do (
    if exist "%%f" (
        findstr /c:"<<<<<<<" "%%f" >nul 2>&1
        if not errorlevel 1 (
            echo [LOI] Van con dau conflict ^("<<<<<<<"^) trong file %%f! Chua push de tranh hong code.
            pause
            exit /b 1
        )
    )
)

echo.
echo [4/5] Cac file thay doi:
git status -s
echo.

git add -A
if errorlevel 1 goto :error

git diff --cached --quiet
if errorlevel 1 (
    set "COMMIT_MSG="
    set /p "COMMIT_MSG=Nhap ghi chu commit (bo trong de dung mac dinh): "
    if "!COMMIT_MSG!"=="" (
        set "STAMP="
        for /f "delims=" %%t in ('powershell -NoProfile -Command "Get-Date -Format ''yyyy-MM-dd HH:mm''" 2^>nul') do set "STAMP=%%t"
        if "!STAMP!"=="" (
            set "COMMIT_MSG=Update Timer webapp"
        ) else (
            set "COMMIT_MSG=Update Timer webapp (!STAMP!)"
        )
    )
    git commit -m "!COMMIT_MSG!"
    if errorlevel 1 goto :error
) else (
    echo [INFO] Khong co thay doi moi de commit.
)

echo.
echo [5/5] Dang push len GitHub (%BRANCH%)...
git push -u origin %BRANCH%
if not errorlevel 1 goto :success

echo.
echo [INFO] Nhanh tren GitHub co commit moi hon. Dang thu pull --rebase...
git pull --rebase --autostash origin %BRANCH%
if not errorlevel 1 (
    git push -u origin %BRANCH%
    if not errorlevel 1 goto :success
) else (
    git rebase --abort >nul 2>&1
    echo [CANH BAO] Khong the tu dong gop ^(co xung dot voi ban tren GitHub^).
)

echo.
set /p "DO_FORCE=Ban co muon ghi de ban tren GitHub bang ban tren may nay? (Y/N): "
if /i "!DO_FORCE!"=="Y" (
    git push -u origin %BRANCH% --force-with-lease
    if not errorlevel 1 goto :success
)
goto :error

:success
echo.
echo [THANH CONG] Da push sach se len https://github.com/khanhtruongnguyen/Timer
echo.
pause
exit /b 0

:error
echo.
echo [LOI] Push that bai. Hay kiem tra thong bao loi o tren ^(mang, quyen truy cap GitHub, hoac conflict^).
echo.
pause
exit /b 1
