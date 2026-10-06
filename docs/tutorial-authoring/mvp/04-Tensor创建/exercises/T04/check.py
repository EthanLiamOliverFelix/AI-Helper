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

from solution import like_and_convert

for data, source_dtype, target_dtype in [([1, 2, 3], torch.int64, torch.float32),
                                        ([[1.5, -2.25]], torch.float64, torch.float32),
                                        ([], torch.int64, torch.float64), (3, torch.float32, torch.float64),
                                        ([0.5, -1.0], torch.float32, torch.float32)]:
    x = torch.tensor(data, dtype=source_dtype, device="cpu")
    before = x.clone()
    result = like_and_convert(x, target_dtype)
    label = f"输入 dtype={source_dtype}, shape={tuple(x.shape)}："
    if expect(isinstance(result, tuple) and len(result) == 2, label + "返回二元组", "tuple 长度2", type(result).__name__):
        tensor_result(result[0], tuple(x.shape), source_dtype, torch.ones_like(before), label + "like：")
        tensor_result(result[1], tuple(x.shape), target_dtype, before.to(dtype=target_dtype, device="cpu"), label + "转换：")
    expect(x.dtype == source_dtype and tuple(x.shape) == tuple(before.shape) and torch.equal(x, before),
           label + "保留输入值与属性", "输入不变", "相同" if torch.equal(x, before) and x.dtype == source_dtype else "已变化")
finish()
