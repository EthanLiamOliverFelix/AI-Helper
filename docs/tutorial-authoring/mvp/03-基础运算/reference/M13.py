from fractions import Fraction
from decimal import Decimal
import math


def fraction_sum(a, b, c, d):
    return Fraction(a, b) + Fraction(c, d)


def decimal_sum(a, b):
    return Decimal(a) + Decimal(b)


def real_functions(x):
    if not 0 < x <= 100:
        raise ValueError("输入应满足0<x<=100")
    return math.sqrt(x), math.exp(x), math.log(x)
