from fractions import Fraction
from decimal import Decimal
import math
from solution import fraction_sum, decimal_sum, real_functions

for a, b, c, d in [(1, 2, 1, 3), (2, 4, -1, 2), (0, 3, 2, 5)]:
    actual = fraction_sum(a, b, c, d)
    assert isinstance(actual, Fraction), f"应返回Fraction，实际类型={type(actual)}"
    expected = Fraction(a, b) + Fraction(c, d)
    assert actual == expected, f"分数目标={expected}，实际={actual}"
for args in [(1, 0, 1, 2), (1, 2, 1, 0)]:
    try:
        fraction_sum(*args)
    except ZeroDivisionError:
        pass
    else:
        raise AssertionError(f"零分母应抛ZeroDivisionError：{args}")
for a, b in [("0.1", "0.2"), ("-2.5", "1.25"), ("0", "0")]:
    actual = decimal_sum(a, b)
    assert isinstance(actual, Decimal), f"应返回Decimal，实际类型={type(actual)}"
    assert actual == Decimal(a) + Decimal(b), f"十进制求和不正确：{a}, {b}，实际={actual}"
for x in [.25, 1, 3, 100]:
    actual = real_functions(x)
    assert isinstance(actual, tuple) and len(actual) == 3, f"应返回三元组，实际={actual}"
    for name, result, expected in zip(("平方根", "自然指数", "自然对数"), actual, (math.sqrt(x), math.exp(x), math.log(x))):
        assert math.isclose(result, expected, rel_tol=1e-9, abs_tol=1e-9), f"{name}目标={expected}，实际={result}"
for x in [-1, 0, 101]:
    try:
        real_functions(x)
    except ValueError:
        pass
    else:
        raise AssertionError(f"越界值{x}应抛ValueError")
print("M13：分数、十进制与实数函数检查通过")
