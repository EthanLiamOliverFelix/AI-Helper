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

from solution import make_constants

original_default = torch.get_default_dtype()
try:
    torch.set_default_dtype(torch.float64)
    for shape, value, dtype in [((2, 3), 2.5, torch.float32), ((), -3, torch.int64),
                                ((0, 3), 7, torch.float64), ((1, 2, 1), -4, torch.float32)]:
        result = make_constants(shape, value, dtype)
        label = f"shape={shape}, value={value}, dtype={dtype}："
        if expect(isinstance(result, tuple) and len(result) == 3, label + "返回三元组", "三个 Tensor 的 tuple", type(result).__name__):
            for actual, fill in zip(result, (0, 1, value)):
                expected = torch.full(shape, fill, dtype=dtype, device="cpu")
                tensor_result(actual, shape, dtype, expected, label + f"填充 {fill}：")
finally:
    torch.set_default_dtype(original_default)
finish()
