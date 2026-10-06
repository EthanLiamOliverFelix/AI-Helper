import math
from solution import Experiment


def require(ok, target, expected, actual):
    if not ok:
        raise AssertionError(f"未完成：{target}；预期 {expected!r}，实际 {actual!r}")


a = Experiment("实验 A")
b = Experiment("实验 B")
require(a.summary() == ("实验 A", 0, None), "空记录", ("实验 A", 0, None), a.summary())
require(a.add(0.1) is None, "add 无返回值", None, "非 None")
a.add(0.3)
result = a.summary()
require(isinstance(result, tuple) and len(result) == 3, "摘要元组", "三元素元组", result)
require(result[:2] == ("实验 A", 2), "名称和计数", ("实验 A", 2), result[:2])
require(type(result[2]) in (int, float) and math.isclose(result[2], 0.2, abs_tol=1e-10),
        "均值", 0.2, result[2])
require(b.summary() == ("实验 B", 0, None), "实例独立", ("实验 B", 0, None), b.summary())
b.add(-2)
require(b.summary() == ("实验 B", 1, -2), "单条负值记录", ("实验 B", 1, -2), b.summary())
require(a.summary() == result, "另一个实例不受影响", result, a.summary())
print("通过：初始化、加入记录、返回接口、空值、均值和实例独立")
