"""One command to run AirCast: python run.py  (trains the model if needed, serves API + UI)."""
import subprocess, sys, threading, time, webbrowser
from pathlib import Path

root = Path(__file__).parent / "backend"
if not (root / "artifacts" / "model.cbm").exists():
    print("Training model (first run only)...")
    subprocess.check_call([sys.executable, "scripts/train.py"], cwd=root)
if not (root / "static" / "index.html").exists():
    sys.exit("Frontend not built. See README: cd frontend && npm install && npm run build")
threading.Thread(target=lambda: (time.sleep(2), webbrowser.open("http://127.0.0.1:8000")), daemon=True).start()
subprocess.call([sys.executable, "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd=root)
