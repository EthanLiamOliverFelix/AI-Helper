import csv
import json
import math
import tempfile
from pathlib import Path
from solution import summarize_csv


def require(ok, target, expected, actual):
    if not ok:
        raise AssertionError(f"未完成：{target}；预期 {expected!r}，实际 {actual!r}")


with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    source, destination = root / "in.csv", root / "out.json"
    for rows in [[], [("中文,A", "0.1"), ("实验 B", "0.3")], [("唯一", "-2")]]:
        with source.open("w", encoding="utf-8", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(["name", "score"])
            writer.writerows(rows)
        before = source.read_bytes()
        result = summarize_csv(source, destination)
        require(isinstance(result, dict), "返回摘要字典", "dict", result)
        require(type(result.get("count")) is int and result["count"] == len(rows),
                "数量", len(rows), result.get("count"))
        require(result.get("names") == [row[0] for row in rows],
                "中文、含逗号名称和顺序", [row[0] for row in rows], result.get("names"))
        expected_mean = sum(float(row[1]) for row in rows) / len(rows) if rows else None
        actual_mean = result.get("mean")
        require(actual_mean is None if not rows else
                type(actual_mean) in (int, float) and math.isclose(actual_mean, expected_mean, abs_tol=1e-10),
                "空记录或均值", expected_mean, actual_mean)
        require(destination.is_file(), "写入 JSON 文件", True, destination.is_file())
        restored = json.loads(destination.read_text(encoding="utf-8"))
        require(restored == result, "返回值和文件一致", result, restored)
        require(source.read_bytes() == before, "不修改输入文件", before, source.read_bytes())
    source.write_text("name,score\nA,abc\n", encoding="utf-8")
    try:
        summarize_csv(source, destination)
    except ValueError:
        pass
    else:
        raise AssertionError("未完成：非法数值必须抛出 ValueError")
    try:
        summarize_csv(root / "missing-input.csv", destination)
    except FileNotFoundError:
        pass
    else:
        raise AssertionError("未完成：缺失输入文件应保留 FileNotFoundError")
    source.write_text("name,score\nA,0.5\n", encoding="utf-8")
    try:
        summarize_csv(source, root / "missing-parent" / "out.json")
    except FileNotFoundError:
        pass
    else:
        raise AssertionError("未完成：缺失输出父目录应保留 FileNotFoundError")
print("通过：CSV 解析、中文和逗号、类型转换、空记录、均值、JSON 持久化及非法值")
