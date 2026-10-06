import torch

def like_and_convert(x, dtype):
    return torch.ones_like(x), x.to(dtype=dtype, device="cpu")
