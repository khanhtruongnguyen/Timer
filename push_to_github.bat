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
    git branch -M %BRANCH%
) else (
    echo [1/4] Da co Git repository.
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo [2/4] Them remote origin: %REPO_URL%
    git remote add origin "%REPO_URL%"
    if errorlevel 1 goto :error
) else (
    echo [2/4] Cap nhat remote origin: %REPO_URL%
    git remote set-url origin "%REPO_URL%"
)

git branch -M %BRANCH%
git config user.name "khanhtruongnguyen"
git config user.email "khanhtruongbs@gmail.com"
git config core.safecrlf false

echo.
echo [3/4] Trang thai file hien tai:
git status -s
echo.

set "COMMIT_MSG="
set /p "COMMIT_MSG=Nhap commit message (Enter de dung mac dinh): "
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Update Timer webapp"

git add -A
if errorlevel 1 goto :error

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "%COMMIT_MSG%"
    if errorlevel 1 goto :error
) else (
    echo [INFO] Khong co thay doi moi de commit, se thu push truc tiep...
)

echo.
echo [4/4] Dang push len origin/%BRANCH%...
git push -u origin %BRANCH%
if errorlevel 1 goto :push_failed

echo.
echo [THANH CONG] Da push len https://github.com/khanhtruongnguyen/Timer
echo.
pause
exit /b 0

:push_failed
echo.
echo [CANH BAO] Push bi tu choi (thuong do repo tren GitHub da co san commit nhu README).
echo Chon cach xu ly:
echo   1. Gop voi lich su tren GitHub (giu README/file cu, uu tien code moi) roi push
echo   2. Force push (ghi de toan bo nhanh main tren GitHub)
echo   3. Huy
echo.
set "CHOICE="
set /p "CHOICE=Nhap lua chon (1/2/3): "
if "%CHOICE%"=="1" goto :do_rebase
if "%CHOICE%"=="2" goto :do_force
goto :end

:do_rebase
echo Dang gop lich su tu origin/%BRANCH%...
git pull --no-rebase --allow-unrelated-histories -X ours origin %BRANCH% --no-edit
if errorlevel 1 (
    echo [LOI] Khong the tu dong gop voi GitHub.
    echo Ban co the chay lai va chon muc 2 (Force push) de day ban moi nhat len.
    pause
    exit /b 1
)
git push -u origin %BRANCH%
if errorlevel 1 goto :error
echo.
echo [THANH CONG] Da gop va push len GitHub!
pause
exit /b 0

:do_force
echo Dang force push len origin/%BRANCH%...
git push -u --force origin %BRANCH%
if errorlevel 1 goto :error
echo.
echo [THANH CONG] Da force push len GitHub!
pause
exit /b 0

:error
echo.
echo [LOI] Co loi xay ra trong qua trinh thuc hien.
pause
exit /b 1

:end
echo Da huy.
pause
exit /b 0
