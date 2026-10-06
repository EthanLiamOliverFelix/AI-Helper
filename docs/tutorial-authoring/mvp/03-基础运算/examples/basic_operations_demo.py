from fractions import Fraction
from decimal import Decimal
import math

print("余额", 100 + 30 - 20)
print("分数和", Fraction(1, 2) + Fraction(1, 3))
print("浮点与十进制", 0.1 + 0.2, Decimal("0.1") + Decimal("0.2"))
print("比例分配", 20 * 2 / 5, 20 * 3 / 5)
print("增长率", (120 - 100) / 100)
print("绝对误差", abs(8 - 10))
print("幂", (-2) ** 2, -2 ** 2)
print("根、指数、对数", math.sqrt(9), math.exp(0), math.log2(8))
assert math.isclose(0.1 + 0.2, 0.3)
