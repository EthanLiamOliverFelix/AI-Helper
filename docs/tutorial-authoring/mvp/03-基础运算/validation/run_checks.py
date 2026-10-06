"""审校用：在隔离目录检验参考实现和失败反馈，不修改学生模板。"""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile

chapter = Path(__file__).resolve().parent.parent
results = {"python": sys.version, "cases": []}
env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1")


def check(question, source, label, should_pass):
    with tempfile.TemporaryDirectory(prefix="audit-", dir=chapter / "validation") as temp:
        root = Path(temp)
        (root / "solution.py").write_text(source, encoding="utf-8")
        shutil.copyfile(chapter / "exercises" / question / "check.py", root / "check.py")
        result = subprocess.run([sys.executable, "-B", "check.py"], cwd=root,
                                env=env, capture_output=True, text=True, encoding="utf-8")
        passed = result.returncode == 0
        results["cases"].append({"question": question, "label": label,
                                  "expected_pass": should_pass, "actual_pass": passed,
                                  "stdout": result.stdout, "stderr": result.stderr})
        if passed != should_pass:
            raise AssertionError(f"{question}/{label}: expected {should_pass}, got {passed}")


for question in ["M11", "M12", "M13"]:
    reference = (chapter / "reference" / f"{question}.py").read_text(encoding="utf-8")
    template = (chapter / "exercises" / question / "solution.py").read_text(encoding="utf-8")
    check(question, reference, "reference", True)
    check(question, template, "TODO raises NotImplementedError", False)

bad = (chapter / "reference" / "M11.py").read_text(encoding="utf-8")
check("M11", bad + "\ndef growth_rate(old, new):\n    return (new-old)/old*100\n",
      "incorrect percent scale", False)
bad = (chapter / "reference" / "M12.py").read_text(encoding="utf-8")
check("M12", bad + "\ndef absolute_error(prediction, actual):\n    return prediction-actual\n",
      "signed error instead of absolute", False)
bad = (chapter / "reference" / "M13.py").read_text(encoding="utf-8")
check("M13", bad + "\ndef fraction_sum(a, b, c, d):\n    return a/b+c/d\n",
      "float instead of Fraction", False)
check("M13", bad + "\ndef real_functions(x):\n    if not 0 < x <= 100: raise ValueError()\n    return math.sqrt(x), math.exp(x), math.log10(x)\n",
      "wrong logarithm base", False)

(chapter / "validation" / "结果.json").write_text(
    json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"独立审校：{len(results['cases'])} 项运行符合预期")
