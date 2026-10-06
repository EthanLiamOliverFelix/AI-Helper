"""独立审校，参考、TODO与典型错误均在临时目录执行。"""
from pathlib import Path
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

chapter = Path(__file__).resolve().parent.parent
env = dict(os.environ, PYTHONUTF8="1", PYTHONDONTWRITEBYTECODE="1")
records = {"python": sys.version, "cases": []}


def run_case(question, source, label, expected_pass):
    with tempfile.TemporaryDirectory(prefix="audit-", dir=chapter / "validation") as directory:
        root = Path(directory)
        (root / "solution.py").write_text(source, encoding="utf-8")
        shutil.copyfile(chapter / "exercises" / question / "check.py", root / "check.py")
        result = subprocess.run([sys.executable, "-B", "check.py"], cwd=root,
                                env=env, capture_output=True, text=True, encoding="utf-8")
        passed = result.returncode == 0
        records["cases"].append({"question": question, "label": label,
                                  "expected_pass": expected_pass, "actual_pass": passed,
                                  "stdout": result.stdout, "stderr": result.stderr})
        if passed != expected_pass:
            raise AssertionError(f"{question}/{label}: expected {expected_pass}, got {passed}")


for question in ["PY-C01", "PY-C02", "PY-C03", "PY-C04"]:
    run_case(question, (chapter / "reference" / f"{question}.py").read_text(encoding="utf-8"),
             "reference", True)
    run_case(question, (chapter / "exercises" / question / "solution.py").read_text(encoding="utf-8"),
             "TODO original traceback", False)

reference = (chapter / "reference" / "PY-C01.py").read_text(encoding="utf-8")
run_case("PY-C01", reference + "\ndef summarize_nonnegative(values, threshold=0):\n    kept=[x for x in values if x > threshold]\n    return {'values':kept,'count':len(kept),'total':sum(kept)}\n",
         "wrong threshold boundary", False)
reference = (chapter / "reference" / "PY-C02.py").read_text(encoding="utf-8")
run_case("PY-C02", reference + "\n_shared=[]\ndef init(self,name):\n    self.name=name\n    self.scores=_shared\nExperiment.__init__=init\n",
         "shared instance list", False)
reference = (chapter / "reference" / "PY-C03.py").read_text(encoding="utf-8")
run_case("PY-C03", reference + "\n_good=summarize_csv\ndef summarize_csv(a,b):\n    try: return _good(a,b)\n    except FileNotFoundError: return {}\n",
         "swallowed file errors", False)
run_case("PY-C04", "def updated_config(config,new_name):\n    result=config.copy()\n    result['name']=new_name\n    return result\n",
         "shallow instead of deep copy", False)
result = subprocess.run([sys.executable, "-B", str(chapter / "examples" / "basics_demo.py")],
                        env=env, capture_output=True, text=True, encoding="utf-8")
records["cases"].append({"question":"demo", "actual_pass":result.returncode==0,
                          "stdout":result.stdout, "stderr":result.stderr})
if result.returncode:
    raise AssertionError(result.stderr)
atomic_ids = {part for path in (chapter / "chapters").glob("*.md")
              for part in re.findall(r"C01-g01-\d{2}", path.read_text(encoding="utf-8"))}
records["atomic_id_count"] = len(atomic_ids)
if atomic_ids != {f"C01-g01-{index:02d}" for index in range(1, 50)}:
    raise AssertionError("原子ID必须恰好覆盖01至49")
with tempfile.TemporaryDirectory(prefix="hello-", dir=chapter / "validation") as directory:
    root = Path(directory)
    (root / "hello.py").write_text('print("你好，Python")\n', encoding="utf-8")
    result = subprocess.run([sys.executable, "-B", "hello.py"], cwd=root, env=env,
                            capture_output=True, text=True, encoding="utf-8")
    passed = result.returncode == 0 and result.stdout.strip() == "你好，Python"
    records["cases"].append({"question":"hello.py", "actual_pass":passed,
                              "stdout":result.stdout, "stderr":result.stderr})
    if not passed:
        raise AssertionError("首次运行小程序验证失败")
(chapter / "validation" / "独立验证结果.json").write_text(
    json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"独立审校：{len(records['cases'])} 项运行符合预期，完整原子 ID {records['atomic_id_count']} 个")
