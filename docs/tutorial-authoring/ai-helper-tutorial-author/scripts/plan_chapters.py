"""Select C/E chapters from the live AI Helper catalog; no model calls or writes to it."""
import argparse
import json
from pathlib import Path
import re

SKILL = Path(__file__).resolve().parents[1]


def build_plan(repository, series=None, module=None, chapter=None, remaining=False, material_index=None):
    snapshot = json.loads((SKILL / "references/catalog.json").read_text(encoding="utf-8"))
    catalog = repository / "src/data/researchCatalog.ts"
    live = catalog.exists()
    if live:
        text = catalog.read_text(encoding="utf-8")
        marker = "export const CURRICULUM_MODULES: CurriculumModule[] = "
        if marker not in text:
            raise ValueError("目录结构变化，需适配读取器；不会用旧快照冒充最新目录")
        modules = json.JSONDecoder().raw_decode(text.split(marker, 1)[1])[0]
    else:
        modules = snapshot["modules"]
    if module and module not in {item["id"] for item in modules}:
        raise ValueError(f"未知模块：{module}")
    if module and series and not module.startswith(series):
        raise ValueError("模块不属于所选C/E系列")
    materials = dict(snapshot["material_index"])
    if material_index:
        extra = json.loads(material_index.read_text(encoding="utf-8"))
        if not isinstance(extra, dict) or not all(isinstance(key, str) and isinstance(value, str) for key, value in extra.items()):
            raise ValueError("教材索引应为原子ID到仓库相对Markdown路径的对象")
        known = {topic["id"] for item in modules for group in item["groups"] for topic in group["topics"]}
        for key, value in extra.items():
            if key not in known:
                raise ValueError(f"教材索引中未知原子ID：{key}")
            target = (repository / value).resolve()
            if Path(value).is_absolute() or not target.is_relative_to(repository.resolve()):
                raise ValueError("教材索引路径应位于仓库内并使用相对路径")
        materials.update(extra)
    tags = snapshot["practice_tags"]
    marking = repository / "docs/AI科研基础主线-原子知识点实践标记-v1.md"
    if live:
        tags = {}
        if marking.exists():
            for line in marking.read_text(encoding="utf-8").splitlines():
                match = re.match(r"\| (C\d{2}-g\d{2}-\d{2}) \|", line)
                if match:
                    labels = re.findall(r"【(编码|库|工具|概念)】", line)
                    if labels:
                        tags[match[1]] = labels
    selected = [item for item in modules if (not series or item["id"].startswith(series)) and (not module or item["id"] == module)]
    if chapter and chapter not in {group["id"] for item in selected for group in item["groups"]}:
        raise ValueError(f"所选范围内没有章节：{chapter}")
    jobs = []
    existing, unknown_tags = 0, 0
    for item in selected:
        for group in item["groups"]:
            if chapter and group["id"] != chapter:
                continue
            topics = []
            for topic in group["topics"]:
                material = materials.get(topic["id"])
                found = bool(material and (repository / material).is_file())
                existing += int(found)
                if remaining and found:
                    continue
                practice = tags.get(topic["id"], [])
                unknown_tags += int(not practice)
                topics.append({**topic, "practice_tags": practice, "practice_status": "已有标记" if practice else "待本批核定", "existing_material": material if found else None})
            if topics:
                jobs.append({"module_id": item["id"], "module_name": item["name"], "chapter_id": group["id"], "chapter_name": group["name"], "series": item["id"][0], "topics": topics, "authoring_status": "待编写或复核", "verification_status": "未由本工具验证", "integration_status": "未由本工具验证"})
    return {"catalog_source": str(catalog) if live else "bundled snapshot", "snapshot_date": snapshot["snapshot_date"] if not live else None, "scope": {"series": series, "module": module, "chapter": chapter, "remaining": remaining}, "counts": {"chapters": len(jobs), "topics": sum(len(job["topics"]) for job in jobs), "existing_material_in_scope": existing, "unclassified_practice": unknown_tags}, "notes": ["仅生成任务清单，不调用AI、不生成正文、不更改课程或进度", "已有文件不等于已审、已运行或已接入；remaining仅排除教材索引中实际存在的文件", "无仓库目录时快照只供规划，不能确定最新范围"], "jobs": jobs}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--series", choices=["C", "E"])
    parser.add_argument("--module")
    parser.add_argument("--chapter")
    parser.add_argument("--remaining", action="store_true")
    parser.add_argument("--material-index", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        plan = build_plan(args.repo.resolve(), args.series, args.module, args.chapter, args.remaining, args.material_index)
    except (ValueError, OSError, KeyError) as error:
        parser.error(str(error))
    output = json.dumps(plan, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(output + "\n", encoding="utf-8")
        print(json.dumps(plan["counts"], ensure_ascii=False))
    else:
        print(output)
