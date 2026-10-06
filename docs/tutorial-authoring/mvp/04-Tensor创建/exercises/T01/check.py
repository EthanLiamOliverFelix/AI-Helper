import torch

failures = []
def expect(ok, goal, expected, actual):
    if not ok:
        failures.append(goal)
        print(f"未完成目标：{goal}；预期={expected!r}；实际={actual!r}")
    return ok

def tensor_result(x, shape, dtype, expected, goal):
    if not expect(isinstance(x, torch.Tensor), goal + "返回 Tensor", "torch.Tensor", type(x).__name__):
        return
    good_shape = expect(tuple(x.shape) == shape, goal + "形状", shape, tuple(x.shape))
    good_dtype = expect(x.dtype == dtype, goal + "类型", str(dtype), str(x.dtype))
    good_device = expect(x.device.type == "cpu", goal + "设备", "cpu", str(x.device))
    if good_shape and good_dtype and good_device:
        if dtype in (torch.float32, torch.float64):
            match = torch.allclose(x, expected, rtol=1e-6, atol=1e-7)
        else:
            match = torch.equal(x, expected)
        expect(match, goal + "元素值", expected.tolist(), x.tolist())

def finish():
    if failures:
        raise SystemExit(1)
    print("全部目标通过")

from solution import tensor_info
import copy

for data in [3, -0.25, [], [1, 2, 3], [[1, 2], [3, 4]], [[[-1, 0, 2]]]]:
    before = copy.deepcopy(data)
    expected = torch.tensor(data, dtype=torch.float32, device="cpu")
    result = tensor_info(data)
    label = f"输入 {data!r}："
    if expect(isinstance(result, dict), label + "返回字典", "dict", type(result).__name__):
        tensor_result(result.get("tensor"), tuple(expected.shape), torch.float32, expected, label)
        expect(result.get("shape") == tuple(expected.shape) and isinstance(result.get("shape"), tuple),
               label + "元组 shape", tuple(expected.shape), result.get("shape"))
        expect(type(result.get("ndim")) is int and result.get("ndim") == expected.ndim,
               label + "整数 ndim", expected.ndim, result.get("ndim"))
        expect(type(result.get("numel")) is int and result.get("numel") == expected.numel(),
               label + "整数 numel", expected.numel(), result.get("numel"))
    expect(data == before, label + "不修改输入数据", before, data)
finish()
