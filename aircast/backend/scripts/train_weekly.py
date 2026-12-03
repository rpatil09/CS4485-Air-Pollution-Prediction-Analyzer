import sys
from pathlib import Path

from app import config
from app.weekly import train_weekly

if __name__ == "__main__":
    csv = Path(sys.argv[1]) if len(sys.argv) > 1 else config.DATA_CSV
    train_weekly(csv)
