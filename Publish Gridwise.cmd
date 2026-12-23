@echo off
setlocal
cd /d "%~dp0"
echo Publishing Gridwise to github.com/roshanraj9136/gridwise-rag and Vercel.
node tools\publish.mjs
if errorlevel 1 echo Some steps did not finish. See the status above.
pause