import torch

def make_samples(start, stop, count, seed, shape):
    generator = torch.Generator(device="cpu").manual_seed(seed)
    return (torch.arange(start, stop, dtype=torch.float32, device="cpu"),
            torch.linspace(start, stop, steps=count, dtype=torch.float32, device="cpu"),
            torch.rand(shape, generator=generator, dtype=torch.float32, device="cpu"))
