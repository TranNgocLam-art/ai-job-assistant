@echo off
cd /d "%~dp0"
set "OLD=%USERPROFILE%\Downloads\files\ai-job-assistant"
if not exist .env if exist "%OLD%\.env" copy "%OLD%\.env" .env >nul
if not exist jobs_v2.db if exist "%OLD%\jobs_v2.db" copy "%OLD%\jobs_v2.db" jobs_v2.db >nul
if not exist .venv py -m venv .venv
if not exist .venv\Scripts\python.exe goto error
echo Dang cai thu vien, lan dau co the mat vai phut...
.venv\Scripts\python -m pip install -q -r backend\requirements.txt || goto error
if not exist .env (
  copy .env.example .env >nul
  echo Dien AI_API_KEY, luu file roi dong Notepad de tiep tuc.
  notepad .env
)
cd frontend
call npm install --no-audit --no-fund || goto error
call npm run build || goto error
cd ..
start "" /min cmd /c "timeout /t 4 >nul & start http://localhost:8000"
echo Web chay tai http://localhost:8000 - giu nguyen cua so nay.
.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --port 8000
:error
echo Co loi. Hay chup man hinh cua so nay.
pause
