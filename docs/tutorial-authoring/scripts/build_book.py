"""Assemble the reviewed MVP chapters, keeping source links usable."""
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PACKAGES = [("第一篇：文件与路径", "01-文件与路径"), ("第二篇：Python 基础", "02-Python基础"), ("第三篇：基础运算", "03-基础运算"), ("第四篇：Tensor 创建", "04-Tensor创建")]


def rewrite(source):
    def replace_link(match):
        label, target = match.groups()
        if target.startswith(("http:", "https:", "#", "mailto:", "/")):
            return match.group(0)
        file_name, separator, anchor = target.partition("#")
        destination = (source.parent / file_name).resolve()
        if not destination.is_relative_to(ROOT):
            raise ValueError(f"Link outside delivery: {source}: {target}")
        if not destination.exists():
            raise ValueError(f"Missing link: {source}: {target}")
        return f"[{label}]({destination.relative_to(ROOT).as_posix()}{separator}{anchor})"

    result, fenced = [], False
    for line in source.read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
        if not fenced:
            heading = re.match(r"^(#{1,6})\s", line)
            if heading:
                line = "#" * min(6, len(heading[1]) + 2) + line[len(heading[1]):]
            line = re.sub(r"\[([^\]]+)\]\(([^\s()]+)\)", replace_link, line)
        result.append(line)
    if fenced:
        raise ValueError(f"Unclosed code fence: {source}")
    return "\n".join(result)


if __name__ == "__main__":
    parts = ["# MVP 入门教程合订本", "本书由分章教材汇总。适用范围、审校与执行状态见 [汇总说明](MVP教程汇总.md)。尚未接入程序页面，学生模板与参考实现分开保存。", "[完整章节拆分清单](章节拆分与交付清单.md)"]
    for title, directory in PACKAGES:
        base = ROOT / "mvp" / directory
        sources = [base / "教程.md", *sorted((base / "chapters").glob("*.md")), base / "题单.md"]
        parts.append(f"## {title}")
        for source in sources:
            parts.append(f"原始文件：[查看独立章节]({source.relative_to(ROOT).as_posix()})\n\n" + rewrite(source))
    (ROOT / "MVP入门教程合订本.md").write_text("\n\n---\n\n".join(parts) + "\n", encoding="utf-8")
    output = ROOT / "MVP入门教材包.zip"
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for source in sorted(ROOT.rglob("*")):
            if source.is_file() and source != output and "__pycache__" not in source.parts:
                archive.write(source, source.relative_to(ROOT).as_posix())
    with zipfile.ZipFile(output) as archive:
        assert archive.testzip() is None
    print("Assembled book and delivery ZIP.")
