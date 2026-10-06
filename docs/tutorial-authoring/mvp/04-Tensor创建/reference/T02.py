import torch

def make_constants(shape, value, dtype):
    return (torch.zeros(shape, dtype=dtype, device="cpu"),
            torch.ones(shape, dtype=dtype, device="cpu"),
            torch.full(shape, value, dtype=dtype, device="cpu"))
