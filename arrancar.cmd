@echo off
cd /d "%~dp0"
python -m uvicorn servidor:app --host 127.0.0.1 --port 8099
start http://127.0.0.1:8099
