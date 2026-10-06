"""Check stable atomic IDs in teaching text against the existing catalog."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
REPOSITORY = ROOT.parents[1]
SCOPES = {"01-文件与路径": ("C00", 1), "02-Python基础": ("C01", 8), "03-基础运算": ("C02", 1), "04-Tensor创建": ("C04", 2)}


if __name__ == "__main__":
    catalog = (REPOSITORY / "src/data/researchCatalog.ts").read_text(encoding="utf-8")
    modules = json.JSONDecoder().raw_decode(catalog.split("export const CURRICULUM_MODULES: CurriculumModule[] = ", 1)[1])[0]
    rows = []
    for name, (module_id, chapter_count) in SCOPES.items():
        expected = {topic["id"] for module in modules if module["id"] == module_id for group in module["groups"][:chapter_count] for topic in group["topics"]}
        folder = ROOT / "mvp" / name
        documents = [folder / "教程.md", *sorted((folder / "chapters").glob("*.md"))]
        text = "\n".join(source.read_text(encoding="utf-8") for source in documents)
        found = set(re.findall(r"C\d{2}-g\d{2}-\d{2}", text))
        rows.append({"chapter": name, "expected": len(expected), "indexed": len(found & expected), "missing": sorted(expected - found)})
    (ROOT / "原子覆盖验证.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(rows, ensure_ascii=False, indent=2))
    # ID presence supports indexing only; independent review verifies actual teaching coverage.
    raise SystemExit(1 if any(row["missing"] for row in rows) else 0)
