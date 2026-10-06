"""按小章节依次展示；仅标准库，文件演示写入临时目录。"""
import copy
import csv
import json
import tempfile
from pathlib import Path


def containers_and_loops():
    values = [10, 20, 30, 40]
    print("索引与切片", values[0], values[-1], values[1:3], values[::-1])
    total = 0
    for value in [2, 4, 6]:
        total = total + value
    print("累计", total)
    for value in [3, -1, 8, 99, 2]:
        if value == 99:
            break
        if value < 0:
            continue
        print("保留", value)


def file_demo():
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        note = root / "note.txt"
        with note.open("w", encoding="utf-8") as file:
            file.write("实验 A\n分数：0.8\n")
        print("文本", note.read_text(encoding="utf-8").strip())
        csv_path = root / "scores.csv"
        with csv_path.open("w", encoding="utf-8", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(["name", "score"])
            writer.writerow(["实验,A", 0.8])
        with csv_path.open("r", encoding="utf-8", newline="") as file:
            for row in csv.DictReader(file):
                print("CSV", row["name"], float(row["score"]))
        json_path = root / "record.json"
        record = {"name": "实验 A", "scores": [0.8, 0.9], "done": True}
        with json_path.open("w", encoding="utf-8") as file:
            json.dump(record, file, ensure_ascii=False, indent=2)
        with json_path.open("r", encoding="utf-8") as file:
            print("JSON", json.load(file)["name"])


class Experiment:
    def __init__(self, name):
        self.name = name
        self.scores = []

    def add(self, score):
        self.scores.append(score)

    def count(self):
        return len(self.scores)


class NamedExperiment(Experiment):
    def label(self):
        return "记录：" + self.name


def main():
    price, count = 20, 3
    print("赋值", price * count)
    print("数值", 0.1 + 0.2, -7 // 3, -2 ** 2, (-2) ** 2)
    print("文本和比较", "3" + "4", int("3") + 4, price > 0)
    containers_and_loops()
    file_demo()
    experiment = NamedExperiment("trial-a")
    experiment.add(0.8)
    alias = experiment
    alias.add(0.6)
    print("类", experiment.label(), experiment.count(), alias is experiment)
    original = [[1, 2], [3, 4]]
    shallow = original.copy()
    deep = copy.deepcopy(original)
    shallow[0].append(9)
    print("复制", original, deep)
    try:
        int("abc")
    except ValueError as error:
        print("已知输入错误", type(error).__name__)
    print("演示结束；临时记录目录已自动清理")


if __name__ == "__main__":
    main()
