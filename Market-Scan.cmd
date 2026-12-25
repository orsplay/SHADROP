@echo off
cd /d "%~dp0"
start "" /min python -X utf8 bot\market_publish.py
python -X utf8 -u bot\market_scan.py
pause
