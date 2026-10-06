"""完整演示。需已安装 PyTorch；所有操作限定 CPU。"""
import torch

cases = [3, [3, 5, 7], [[1, 2, 3], [4, 5, 6]]]
for data in cases:
    x = torch.tensor(data, dtype=torch.float32, device="cpu")
    print(x, "shape=", tuple(x.shape), "ndim=", x.ndim,
          "numel=", x.numel(), "dtype=", x.dtype, "device=", x.device)
empty = torch.zeros((0, 3), dtype=torch.float32, device="cpu")
print("empty:", tuple(empty.shape), empty.ndim, empty.numel())
x = torch.tensor([1, 2, 3], dtype=torch.int64, device="cpu")
y = x.to(dtype=torch.float32, device="cpu")
print("convert:", x.dtype, y.dtype)
print("constants:", torch.zeros((2, 3), device="cpu"),
      torch.ones((2, 3), device="cpu"),
      torch.full((2, 3), 7.5, dtype=torch.float32, device="cpu"))
print("arange:", torch.arange(1, 7, 2, device="cpu"))
print("linspace:", torch.linspace(0, 1, steps=5, device="cpu"))
print("like:", torch.ones_like(x))
g1 = torch.Generator(device="cpu").manual_seed(123)
g2 = torch.Generator(device="cpu").manual_seed(123)
a = torch.rand((2, 3), generator=g1, dtype=torch.float32, device="cpu")
b = torch.rand((2, 3), generator=g2, dtype=torch.float32, device="cpu")
print("same seed in same environment:", torch.equal(a, b))
