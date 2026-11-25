"""One command to run AirCast: python run.py  (trains the model if needed, serves API + UI)."""
import subprocess, sys, threading, time, webbrowser
from pathlib import Path

root = Path(__file__).parent / "backend"
if not (root / "artifacts" / "model_h1.cbm").exists():
    print("Training the 1- to 7-day models (first run only, a few minutes)...")
    subprocess.check_call([sys.executable, "-m", "scripts.train"], cwd=root)
if not (root / "static" / "index.html").exists():
    sys.exit("Frontend not built. See README: cd frontend && npm install && npm run build")
threading.Thread(target=lambda: (time.sleep(2), webbrowser.open("http://127.0.0.1:8000")), daemon=True).start()
print("Checking trained-model comparisons in the background. First evaluation can take several minutes.")
comparison = subprocess.Popen([sys.executable, "-m", "scripts.compare_models"], cwd=root)
try:
    subprocess.call([sys.executable, "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd=root)
finally:
    if comparison.poll() is None:
        comparison.terminate()
        comparison.wait()

