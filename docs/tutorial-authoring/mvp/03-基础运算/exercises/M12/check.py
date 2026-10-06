import math
from solution import signed_update, absolute_error, integer_power

for balance, delta in [(100, 30), (10, -20), (0, 0), (-5, 2), (0.1, 0.2)]:
    actual = signed_update(balance, delta)
    assert math.isclose(actual, balance + delta, rel_tol=1e-9, abs_tol=1e-9), f"余额目标={balance + delta}，实际={actual}"
for prediction, target in [(8, 10), (10, 8), (-2, 3), (1, 1), (0.3, 0.1)]:
    actual = absolute_error(prediction, target)
    assert math.isclose(actual, abs(prediction - target), rel_tol=1e-9, abs_tol=1e-9), f"绝对误差应为{abs(prediction-target)}，实际={actual}"
for base, exponent in [(2, 3), (-2, 2), (-2, 3), (2, -2), (4, 0), (0, 0), (0, 3)]:
    actual = integer_power(base, exponent)
    assert math.isclose(actual, base ** exponent, rel_tol=1e-9, abs_tol=1e-9), f"幂目标={base ** exponent}，实际={actual}"
try:
    integer_power(0, -1)
except ZeroDivisionError:
    pass
else:
    raise AssertionError("零底数负指数应抛ZeroDivisionError")
print("M12：符号、绝对误差和乘方检查通过")
