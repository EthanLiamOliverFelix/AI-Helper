import math
from solution import summarize_nonnegative


def require(ok, target, expected, actual):
    if not ok:
        raise AssertionError(f"未完成：{target}；预期 {expected!r}，实际 {actual!r}")


for values, threshold, kept in [([], 0, []), ([-2, -1], 0, []),
                               ([-1, 0, 2.5, 2.5], 0, [0, 2.5, 2.5]),
                               ([-3, -2, 0], -2, [-2, 0]),
                               ([2, 1, 3], 2, [2, 3])]:
    before = values.copy()
    result = summarize_nonnegative(values, threshold)
    require(isinstance(result, dict), "返回字典", "dict", type(result).__name__)
    require(result.get("values") == kept, "筛选条件和顺序", kept, result.get("values"))
    require(type(result.get("count")) is int and result["count"] == len(kept),
            "整数数量", len(kept), result.get("count"))
    total = result.get("total")
    require(type(total) in (int, float) and math.isclose(total, sum(kept), abs_tol=1e-10),
            "总和", sum(kept), total)
    require(values == before, "保持输入不变", before, values)
require(summarize_nonnegative([0, -1])["values"] == [0], "默认阈值", [0], "结果错误")
print("通过：筛选、顺序、计数、总和、默认值、边界和输入保护")
