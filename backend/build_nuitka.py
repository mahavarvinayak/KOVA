"""Compile KOVA Python backend into a native C-compiled binary via Nuitka for commercial IP protection."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> None:
    entry = ROOT / "kova_entry.py"
    entry.write_text(
        "import os, uvicorn\n"
        "from kova_core.main import app\n"
        "if __name__ == '__main__':\n"
        "    uvicorn.run(app, host='127.0.0.1', port=int(os.environ.get('KOVA_PORT', '8420')))\n",
        encoding="utf-8",
    )
    cmd = [
        sys.executable,
        "-m",
        "nuitka",
        "--standalone",
        "--onefile",
        "--assume-yes-for-downloads",
        "--output-dir=dist_native",
        "--output-filename=kova-engine",
        "--include-package=kova_core",
        str(entry),
    ]
    print("Running:", " ".join(cmd))
    subprocess.run(cmd, cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
