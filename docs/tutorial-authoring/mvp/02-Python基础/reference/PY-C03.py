import csv
import json


def summarize_csv(input_path, output_path):
    names = []
    scores = []
    with open(input_path, "r", encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            names.append(row["name"])
            scores.append(float(row["score"]))
    result = {"count": len(scores),
              "mean": sum(scores) / len(scores) if scores else None,
              "names": names}
    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(result, file, ensure_ascii=False, indent=2)
    return result
