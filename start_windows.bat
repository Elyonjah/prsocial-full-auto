@echo off
cd /d %~dp0
if not exist .venv py -3 -m venv .venv
call .venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
set /p GROQ_API_KEY=Groq API key (Enter to skip): 
set /p EXTENSION_TOKEN=Set a long private extension token (Enter to skip): 
set /p APP_PASSWORD=Set a dashboard password (Enter to skip): 
set PORT=7860
python app.py
pause
