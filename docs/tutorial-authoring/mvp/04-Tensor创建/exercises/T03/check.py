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

from solution import make_samples

for start, stop, count, seed, shape in [(0, 4, 5, 123, (2, 3)), (-3, 2, 3, 7, (1,)),
                                       (2, 2, 2, 123, (0, 3)), (1, 3, 2, 0, ()),
                                       (0, 1, 6, 15, (2, 2))]:
    state = torch.random.get_rng_state().clone()
    result = make_samples(start, stop, count, seed, shape)
    expect(torch.equal(state, torch.random.get_rng_state()), "不改变全局 CPU 随机状态", "原状态不变", "相同" if torch.equal(state, torch.random.get_rng_state()) else "已变化")
    label = f"输入 {(start, stop, count, seed, shape)!r}："
    if expect(isinstance(result, tuple) and len(result) == 3, label + "返回三元组", "tuple 长度 3", type(result).__name__):
        expected_range = torch.arange(start, stop, dtype=torch.float32, device="cpu")
        expected_line = torch.linspace(start, stop, steps=count, dtype=torch.float32, device="cpu")
        generator = torch.Generator(device="cpu").manual_seed(seed)
        expected_random = torch.rand(shape, generator=generator, dtype=torch.float32, device="cpu")
        tensor_result(result[0], tuple(expected_range.shape), torch.float32, expected_range, label + "arange：")
        tensor_result(result[1], (count,), torch.float32, expected_line, label + "linspace：")
        tensor_result(result[2], shape, torch.float32, expected_random, label + "种子采样：")
        if isinstance(result[2], torch.Tensor):
            expect(bool(((result[2] >= 0) & (result[2] < 1)).all()), label + "随机值范围", "[0,1)", result[2].tolist())
        again = make_samples(start, stop, count, seed, shape)
        if isinstance(again, tuple) and len(again) == 3 and isinstance(again[2], torch.Tensor) and isinstance(result[2], torch.Tensor):
            expect(torch.equal(result[2], again[2]), label + "同输入重复调用", result[2].tolist(), again[2].tolist())
finish()
