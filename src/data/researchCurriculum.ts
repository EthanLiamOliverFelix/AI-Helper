import type { SkillNode } from '../types'

export interface ResearchLesson extends SkillNode {
  explanation: string
  objective: string
  hint: string
  starter: string
  check: string
  legacyStarter: string
  legacyCheck: string
}

const lesson = (id: string, name: string, prerequisites: string[], level: number, explanation: string, objective: string, hint: string, body: string): ResearchLesson => {
  const boundary = body.indexOf('\n\n')
  const implementation = body.slice(0, boundary)
  const validation = body.slice(boundary + 2)
  const functionName = /^def (\w+)/.exec(implementation)![1]
  return {
  id, name, prerequisites, level, category: 'PyTorch · Tensor 基础', description: objective, tags: [name, 'PyTorch'], explanation, objective, hint,
  starter: `"""${name}\n目标：${objective}\n补全 TODO 后，在同一目录运行 python check.py 验证结果。\n"""\nimport torch\n\n${implementation}\n`,
  check: `"""${name}：教程例题验证脚本。"""\nimport torch\nfrom solution import ${functionName}\n\ndef main():\n${validation.split('\n').map(line => `    ${line}`).join('\n')}\n    print("检查通过：${name}")\n\nif __name__ == "__main__":\n    main()\n`,
  legacyStarter: `"""${name}\n目标：${objective}\n补全 TODO 后运行；断言失败时检查错误信息。\n"""\nimport torch\n\n${body}\nprint("检查通过：${name}")\n`,
  legacyCheck: `${validation}\nprint("检查通过：${name}")`,
  }
}

export const TENSOR_LESSONS: ResearchLesson[] = [
  lesson('tensor-create', 'Tensor 创建与类型', [], 0,
    'Tensor 是 PyTorch 的多维数组。shape 描述每一维的长度，dtype 决定数值类型，device 描述张量所在计算设备。本模块只使用 CPU。',
    '创建一个形状为 (2, 3)、类型为 float32、元素全为 1 的 CPU 张量。',
    '查看 torch.ones 的 size、dtype 和 device 参数。',
    'def make_tensor():\n    # TODO: 返回目标张量\n    raise NotImplementedError("请完成张量创建")\n\nx = make_tensor()\nassert isinstance(x, torch.Tensor)\nassert x.shape == (2, 3), "检查 shape"\nassert x.dtype == torch.float32, "检查 dtype"\nassert x.device.type == "cpu"\nassert torch.equal(x, torch.ones(2, 3)), "元素应全部为 1"'),
  lesson('tensor-shape', 'Shape 与维度变换', ['tensor-create'], 1,
    'reshape 重新组织元素而不改变元素数量；transpose 交换两个轴。将 (2, 3) 改成 (3, 2) 不一定得到转置结果。应同时检查形状和元素顺序。',
    '将输入矩阵的行列互换，保留对应元素。',
    '二维转置交换第 0 和第 1 个轴；输出第一行来自输入第一列。',
    'def transpose_matrix(x):\n    # TODO: 转置二维张量\n    raise NotImplementedError("请完成维度变换")\n\nx = torch.arange(6).reshape(2, 3)\ny = transpose_matrix(x)\nassert y.shape == (3, 2)\nassert torch.equal(y, torch.tensor([[0, 3], [1, 4], [2, 5]])), "reshape 不等于转置"'),
  lesson('tensor-broadcast', '广播与批处理', ['tensor-shape'], 2,
    '广播从末尾对齐维度：两个维度相等，或其中一个为 1，就能广播。给 [B, D] 加 [D] 偏置时，偏置应用到每个样本。',
    '给每一行加同一个偏置向量，并支持不同 batch 大小。',
    '无需 Python 循环；[B, D] 和 [D] 可以直接逐元素运算。',
    'def add_bias(x, bias):\n    # TODO: 对所有样本添加偏置\n    raise NotImplementedError("请完成广播")\n\nbias = torch.tensor([1., 2., 3.])\nfor batch in (1, 4):\n    x = torch.zeros(batch, 3)\n    y = add_bias(x, bias)\n    assert y.shape == x.shape\n    assert torch.equal(y, bias.expand(batch, -1)), "检查每一行偏置"'),
  lesson('tensor-matmul', '矩阵乘法与线性层', ['tensor-broadcast'], 3,
    '矩阵乘法要求内侧维度相同：[B, D] @ [D, O] 得到 [B, O]。逐元素乘法 * 不执行特征聚合。线性变换写成 XW + b，先明确 W 的维度约定。',
    '实现 XW + b，得到二维线性变换结果。',
    '使用 @ 或 torch.matmul；偏置通过广播加入输出。',
    'def linear(x, weight, bias):\n    # TODO: weight 形状为 [D, O]\n    raise NotImplementedError("请完成线性变换")\n\nx = torch.tensor([[1., 2., 3.], [0., 1., 0.]])\nw = torch.tensor([[1., 0.], [0., 1.], [1., 1.]])\nb = torch.tensor([1., -1.])\ny = linear(x, w, b)\nassert y.shape == (2, 2)\nassert torch.allclose(y, torch.tensor([[5., 4.], [1., 0.]])), "检查矩阵乘法与偏置"'),
  lesson('tensor-autograd', 'Autograd 与梯度', ['tensor-matmul'], 4,
    'requires_grad=True 让 PyTorch 记录运算。对标量损失调用 backward 后，叶子张量的 grad 保存梯度。detach 可能切断计算图；重复 backward 会累积梯度。',
    '计算 sum(x²)，反向传播，并验证梯度等于 2x。',
    '保留输入 x 的计算图；先求平方和，再调用 backward。',
    'def squared_sum(x):\n    # TODO: 返回标量损失，保留计算图\n    raise NotImplementedError("请完成损失计算")\n\nx = torch.tensor([1., 2., -3.], requires_grad=True)\nloss = squared_sum(x)\nassert loss.ndim == 0\nassert torch.allclose(loss, torch.tensor(14.))\nloss.backward()\nassert x.grad is not None, "计算图可能被切断"\nassert torch.allclose(x.grad, 2 * x.detach()), "梯度应为 2x"'),
  lesson('tensor-step', '一次参数更新', ['tensor-autograd'], 5,
    '最小训练步骤包括清空梯度、前向计算、损失、反向传播和参数更新。手动更新时用 no_grad 避免把更新写入计算图。本练习验证更新确实降低损失。',
    '对 loss=(w-3)² 做一次梯度下降，学习率为 0.1。',
    '执行 loss.backward()，在 torch.no_grad() 中更新 w；每次迭代清空梯度。',
    'def train_step(w, lr):\n    # TODO: 清空梯度、计算损失、反向传播、更新参数\n    raise NotImplementedError("请完成训练步骤")\n\nw = torch.tensor(0., requires_grad=True)\nbefore = (w.detach() - 3).square().item()\ntrain_step(w, 0.1)\nassert torch.allclose(w.detach(), torch.tensor(0.6)), "一次更新应得到 w=0.6"\nassert (w.detach() - 3).square().item() < before\ntrain_step(w, 0.1)\nassert torch.allclose(w.detach(), torch.tensor(1.08)), "检查是否清空上一次梯度"'),
]

// Only one module has lessons in this release; all other entries are headings.
export const RESEARCH_MODULES = [
  { id: 'foundations', name: '数学基础与科研工具', summary: '线性代数、概率、NumPy / Pandas、Git 与服务器', available: false },
  { id: 'machine-learning', name: '机器学习与数据', summary: '经典模型、数据处理、采样与数据划分', available: false },
  { id: 'deep-learning', name: '深度学习与训练', summary: '神经网络、损失、优化器与学习率', available: false },
  { id: 'tensor', name: 'PyTorch：Tensor 基础', summary: '从张量创建到一次参数更新', available: true },
  { id: 'vision', name: 'CNN 与计算机视觉', summary: '分类、检测、分割与 Vision Transformer', available: false },
  { id: 'transformer', name: 'Attention 与 Transformer', summary: 'Q/K/V、多头注意力与位置编码', available: false },
  { id: 'llm', name: '大语言模型', summary: 'Tokenizer、预训练、后训练、PEFT 与 RAG', available: false },
  { id: 'generative', name: 'Diffusion 与生成模型', summary: '加噪、去噪、采样、条件控制与 GAN', available: false },
  { id: 'debug', name: 'Debug 与工程优化', summary: 'Shape、梯度、稳定性、显存与性能', available: false },
  { id: 'evaluation', name: '评测与科研可信度', summary: '统计检验、多种子、消融与数据泄漏', available: false },
  { id: 'research', name: '论文复现与独立研究', summary: 'Baseline、假设、实验管理与科研写作', available: false },
  { id: 'advanced', name: '高级研究方向', summary: '多模态、图网络、强化学习、Agent 与医学 AI', available: false },
]
