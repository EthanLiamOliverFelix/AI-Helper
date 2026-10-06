import torch

def tensor_info(data):
    x = torch.tensor(data, dtype=torch.float32, device="cpu")
    return {"tensor": x, "shape": tuple(x.shape), "ndim": x.ndim, "numel": x.numel()}
