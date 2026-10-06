import math
from solution import split_total, growth_rate


def raises(expected, function, *args):
    try:
        function(*args)
    except expected:
        return
    raise AssertionError(f"应抛出 {expected.__name__}，输入={args}")


for total, left, right, expected in [(20, 2, 3, (8, 12)), (7, 1, 1, (3.5, 3.5)), (0, 1, 3, (0, 0)), (8, 0, 2, (0, 8))]:
    result = split_total(total, left, right)
    assert isinstance(result, tuple) and len(result) == 2, f"目标：返回二元组；实际={result!r}"
    for actual, target in zip(result, expected):
        assert math.isclose(actual, target, rel_tol=1e-9, abs_tol=1e-9), f"分配目标={expected}，实际={result}"
for args in [(-1, 1, 1), (1, -1, 2), (1, 1, -1), (1, 0, 0)]:
    raises(ValueError, split_total, *args)
for old, new, expected in [(100, 120, .2), (120, 100, -1/6), (10, 10, 0), (10, -5, -1.5)]:
    result = growth_rate(old, new)
    assert math.isclose(result, expected, rel_tol=1e-9, abs_tol=1e-9), f"增长比例应为{expected}，实际={result}"
for old in [0, -1]:
    raises(ValueError, growth_rate, old, 10)
print("M11：分配、增长比例及无效输入检查通过")
