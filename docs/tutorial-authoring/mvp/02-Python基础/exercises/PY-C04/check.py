import copy
from solution import updated_config


def require(ok, target, expected, actual):
    if not ok:
        raise AssertionError(f"未完成：{target}；预期 {expected!r}，实际 {actual!r}")


for original in [{}, {"name": "old", "layers": [2, 3], "note": None},
                 {"name": "old", "nested": {"values": [[1], [2]], "enabled": True}}]:
    before = copy.deepcopy(original)
    result = updated_config(original, "新实验")
    expected = copy.deepcopy(before)
    expected["name"] = "新实验"
    require(result == expected, "仅更新顶层名称", expected, result)
    require(original == before, "原配置保持不变", before, original)
    require(result is not original, "独立外层对象", False, result is original)
    if "layers" in result:
        result["layers"].append(9)
    if "nested" in result:
        result["nested"]["values"][0].append(9)
        result["nested"]["enabled"] = False
    require(original == before, "内部修改不影响原配置", before, original)
print("通过：名称更新、空配置、保留内容和深层独立")
