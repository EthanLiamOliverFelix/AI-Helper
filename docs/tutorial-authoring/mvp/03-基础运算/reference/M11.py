def split_total(total, left, right):
    if total < 0 or left < 0 or right < 0 or left + right == 0:
        raise ValueError("总量和权重需要满足题面约定")
    first = total * left / (left + right)
    return first, total - first


def growth_rate(old, new):
    if old <= 0:
        raise ValueError("旧值必须为正")
    return (new - old) / old
