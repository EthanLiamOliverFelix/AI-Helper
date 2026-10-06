"""Validate tutorial Python files without changing student templates or workspaces."""
import argparse
import ast
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def validate(root):
    records = []
    for chapter in sorted(root.iterdir()):
        if not chapter.is_dir():
            continue
        for source in sorted(chapter.rglob("*.py")):
            ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
            records.append({"file": str(source.relative_to(root)), "check": "syntax", "status": "passed"})
        for check in sorted(chapter.glob("exercises/*/check.py")):
            key = check.parent.name
            reference = chapter / "reference" / (key + ".py")
            if not reference.exists():
                records.append({"file": str(check.relative_to(root)), "check": "reference", "status": "missing"})
                continue
            with tempfile.TemporaryDirectory(prefix="ai-helper-tutorial-") as scratch:
                destination = Path(scratch)
                for source in check.parent.iterdir():
                    if source.is_file():
                        shutil.copy2(source, destination / source.name)
                shutil.copy2(reference, destination / "solution.py")
                result = subprocess.run([sys.executable, "-X", "utf8", "check.py"], cwd=destination, capture_output=True, text=True, encoding="utf-8", timeout=30)
                output = result.stdout + result.stderr
                status = "passed" if result.returncode == 0 else "dependency-unavailable" if "No module named 'torch'" in output else "failed"
                records.append({"file": str(check.relative_to(root)), "check": "reference", "status": status, "output": output.strip()})
    return records


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    rows = validate(args.root.resolve())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({"python": sys.version, "records": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    totals = {state: sum(row["status"] == state for row in rows) for state in ("passed", "dependency-unavailable", "missing", "failed")}
    print(json.dumps(totals, ensure_ascii=False))
    sys.exit(1 if totals["missing"] or totals["failed"] else 0)
