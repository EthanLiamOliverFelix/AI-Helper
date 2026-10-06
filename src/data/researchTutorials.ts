export interface TutorialSection { title: string; body: string; example?: string; question: string; answer: string }
export interface ResearchTutorial { sections: TutorialSection[]; summary: { operations: string; concepts: string; formula: string }; pitfalls: string[]; sources: { title: string; url: string }[] }
const tensorSource = { title: 'PyTorch 官方 · Tensors', url: 'https://docs.pytorch.org/tutorials/beginner/basics/tensorqs_tutorial.html' }
const d2lSource = { title: '动手学深度学习 · 数据操作', url: 'https://zh.d2l.ai/chapter_preliminaries/ndarray.html' }
const autogradSource = { title: 'PyTorch 官方 · 自动微分', url: 'https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html' }
// Original concise lessons; external materials are linked for further reading, not copied.
export const RESEARCH_TUTORIALS: Record<string, ResearchTutorial> = {
  'tensor-create': {
    summary: { operations: '用 `tensor`、`zeros`、`ones` 或 `arange` 创建张量，检查 `shape`、`dtype` 和 `device`。', concepts: '形状描述各轴长度；类型决定数值表示；设备决定计算位置。模型输入通常使用浮点张量。', formula: '元素总数 = 各轴长度的乘积；`shape=(2, 3)` 时，`numel=2×3=6`。' },
    sections: [
      { title: '把数据看成带有形状的数组', body: '一个标量没有轴，一列数字有一个轴，表格有两个轴。shape=(2, 3) 表示两行三列，共六个元素。张量不只是数据，还携带数值类型与设备信息；这三项共同决定后续运算是否兼容。', example: 'import torch\nx = torch.tensor([[2., 4., 6.], [1., 3., 5.]])\nprint(x.shape, x.dtype, x.device)', question: '如果增加一行，shape 与元素总数分别如何改变？', answer: '保持每行 3 个元素时，增加一行后 shape 从 (2, 3) 变为 (3, 3)，元素总数从 6 变为 9。shape 的第一项表示行数，第二项表示列数。' },
      { title: '按目的选择创建方式', body: 'tensor 将已有数据转成张量；zeros 与 ones 创建固定值；arange 创建等距序列。用于神经网络的输入通常需要浮点类型，整数张量不能直接要求浮点梯度。明确写出 dtype 可以减少类型推断带来的意外。', example: 'indices = torch.arange(4)\nfeatures = torch.zeros((4, 2), dtype=torch.float32, device="cpu")', question: 'indices 与 features 的类型为什么不同？', answer: 'torch.arange(4) 使用整数参数创建索引，默认得到 int64；features 在创建时显式指定了 dtype=torch.float32，因此是浮点张量。索引通常用于定位元素，浮点特征用于数值运算与模型计算。' },
    ], pitfalls: ['形状参数和数据内容是两回事。', '默认设备与默认类型可能被其他代码修改，练习中显式指定。'], sources: [tensorSource, d2lSource],
  },
  'tensor-shape': {
    summary: { operations: '用 `reshape` 重新分组，用 `transpose` 交换轴，同时检查形状与元素位置。', concepts: '改变形状保持元素总数；转置改变轴的含义。`-1` 只能推导一个轴的长度。', formula: '`numel(输入)=numel(输出)`；转置满足 `Y[i, j]=X[j, i]`。' },
    sections: [
      { title: '先数元素，再改变形状', body: 'reshape 给同一组元素安排新的轴长度，元素总数必须一致。-1 表示让框架推导一个轴的长度，不能让两个轴都同时待定。先写出输入、输出 shape，再决定是否需要 reshape。', example: 'x = torch.arange(12)\ny = x.reshape(3, 4)\nz = y.reshape(2, -1)\nprint(z.shape)  # (2, 6)', question: '为什么不能把这十二个元素 reshape 成 (3, 5)？', answer: '(3, 5) 需要 3×5=15 个元素，而输入只有 12 个。reshape 只重新组织元素，不增减元素数量，因此会报错。可以改成 (3, 4)、(2, 6) 等乘积为 12 的形状。' },
      { title: '交换轴与重新分组', body: 'transpose 交换轴的含义。例如行代表样本、列代表特征，转置后两者交换。reshape 只是按元素顺序重新分组，不能替代转置。验证结果时既要检查 shape，也要检查指定位置的元素。', example: 'x = torch.tensor([[1, 2, 3], [4, 5, 6]])\nprint(x.reshape(3, 2))\nprint(x.transpose(0, 1))', question: '两个结果中，元素 4 分别位于哪里？', answer: '按从 0 开始的索引，reshape(3, 2) 得到 [[1, 2], [3, 4], [5, 6]]，4 位于 [1, 1]；transpose(0, 1) 得到 [[1, 4], [2, 5], [3, 6]]，4 位于 [0, 1]。reshape 按原顺序重新分组，transpose 则交换行列。' },
    ], pitfalls: ['shape 一样不代表元素顺序一样。', '转置后的张量可能不连续；需要重组时优先考虑 reshape。'], sources: [tensorSource, d2lSource],
  },
  'tensor-broadcast': {
    summary: { operations: '从最后一个轴比较形状，为每列使用 `[D]` 偏置，为每行使用 `[B, 1]` 偏置。', concepts: '对应轴长度相等或其中一个为 1 才能广播；缺少的前导轴视作 1。', formula: '列偏置：`Y[i, j]=X[i, j]+b[j]`；`[B, D]+[D] → [B, D]`。' },
    sections: [
      { title: '从最后一个轴开始比较', body: '广播会从尾部对齐形状。每一对轴长度必须相等，或者其中一个等于 1；缺少的前导轴视作 1。因此 [B, D] 与 [D] 可以相加：偏置向量应用到每一个样本。广播描述运算规则，不要求手动复制偏置。', example: 'x = torch.zeros(2, 3)\nbias = torch.tensor([10., 20., 30.])\nprint(x + bias)', question: '[2, 3] 和 [2] 能直接相加吗？逐轴说明原因。', answer: '不能。[2] 从尾部对齐后可视为 [1, 2]：前一轴的 2 与 1 可以广播，但最后一轴的 3 与 2 既不相等，也没有一个为 1，所以不兼容。若要每行加一个数，应把 [2] 改为 [2, 1]。' },
      { title: '轴的语义比代码短更重要', body: '若每个样本要加一个独立数值，应使用 [B, 1]，让最后一轴扩展到 D。一个常见错误是把 [B] 当成按行广播；当 B 恰好等于 D 时，这种错误还可能悄悄运行。测试时让 batch 与特征数不同。', example: 'x = torch.zeros(4, 3)\nrow_bias = torch.arange(4.).reshape(4, 1)\nprint(x + row_bias)', question: '如何给每一列加偏置？如何给每一行加偏置？', answer: '对形状 [B, D] 的矩阵，每列一个偏置可用 [D] 或 [1, D]，沿样本轴广播；每行一个偏置应使用 [B, 1]，沿特征轴广播。例如 x 为 [4, 3] 时，列偏置有 3 个数，行偏置有 4 个数并 reshape 成 [4, 1]。' },
    ], pitfalls: ['相同长度的轴可能语义不同。', '用至少两种 batch 大小验证批处理代码。'], sources: [tensorSource, d2lSource],
  },
  'tensor-matmul': {
    summary: { operations: '先确定输入和权重形状，再用 `@` 聚合特征并加偏置，核对线性层的权重约定。', concepts: '矩阵乘法的内侧维度必须相同；`nn.Linear` 保存的权重形状是 `[O, D]`。', formula: '`Y=XW+b`；`[B, D] @ [D, O] → [B, O]`。' },
    sections: [
      { title: '输出维度从输入维度推导', body: '矩阵乘法把输入特征组合成输出特征。这里约定 X=[B,D]，W=[D,O]，所以 X@W=[B,O]。内侧维度 D 相同，外侧维度 B、O 保留。每个输出数值都是一行输入与一列权重的点积。', example: 'x = torch.tensor([[2., 1.]])\nw = torch.tensor([[1., 3.], [4., 2.]])\nprint(x @ w)  # [[6., 8.]]', question: '若输出需要五个特征，W 应是什么形状？', answer: '按照本节 X=[B, D]、W=[D, O] 的约定，五个输出特征意味着 O=5，因此 W 应为 [D, 5]。示例输入 D=2，所以 W 是 [2, 5]，输出是 [B, 5]。注意 nn.Linear 内部保存的 weight 使用相反的 [5, D] 约定。' },
      { title: '偏置与线性层的约定', body: '给 X@W 加 [O] 偏置，就得到 XW+b，偏置沿 batch 轴广播。注意 torch.nn.Linear 保存的 weight 形状是 [O,D]，与这里的 W 约定相反，不能直接照搬同一个矩阵乘法表达式。', example: 'layer = torch.nn.Linear(2, 5)\nprint(layer.weight.shape)  # (5, 2)\nprint(layer(torch.zeros(3, 2)).shape)  # (3, 5)', question: '为什么逐元素乘法 * 无法替代 @？', answer: '* 对对应位置的元素相乘（必要时广播），不会沿输入特征轴求和；@ 把一行输入与一列权重相乘再求和，形成输出特征。即使两种运算都能运行，也通常得到不同形状或不同数值。' },
    ], pitfalls: ['先写出 W 的维度约定，再写代码。', '偏置的长度应等于输出特征数。'], sources: [tensorSource, { title: 'PyTorch 官方 · Linear', url: 'https://docs.pytorch.org/docs/stable/generated/torch.nn.Linear.html' }],
  },
  'tensor-autograd': {
    summary: { operations: '给浮点张量设置 `requires_grad=True`，计算标量损失，调用 `backward()` 并查看 `grad`。', concepts: '梯度形状与参数相同，默认累加；`detach()` 会切断计算图关联。', formula: '`L=Σ xᵢ²`，则 `∂L/∂xᵢ=2xᵢ`。' },
    sections: [
      { title: '损失如何关联到参数', body: 'requires_grad=True 表示需要记录关于这个浮点张量的运算。由运算得到的损失连接着计算图，对标量损失调用 backward() 后，叶子张量的 grad 保存导数。对于 sum(x²)，每个分量的导数是 2x。', example: 'x = torch.tensor([2., -1.], requires_grad=True)\nloss = x.square().sum()\nloss.backward()\nprint(x.grad)  # [4., -2.]', question: 'loss 是标量，为什么 x.grad 仍有两个元素？', answer: '梯度表示标量 loss 对每个输入分量的偏导数，因此形状与 x 相同。对于 loss=x[0]²+x[1]²，两个偏导分别为 2x[0] 和 2x[1]；示例中得到 [4, -2]。' },
      { title: '什么时候保留、什么时候切断', body: '训练的前向计算要保留计算图。detach() 适合把结果拿去展示或统计，若在损失路径上使用则会断开关联。梯度默认累加，开始新一轮训练前要清空旧梯度；这与是否重新计算前向结果是两件事。', example: 'x.grad = None\nnew_loss = (3 * x).sum()\nnew_loss.backward()\nprint(x.grad)  # [3., 3.]', question: '把 loss 改成 x.detach().square().sum() 会发生什么？', answer: 'detach() 切断与原 x 的计算图关联。这里得到的 loss 不需要梯度，也没有可用于反向传播的计算图；调用 loss.backward() 会报错，而不是给原 x 计算新的梯度。只在展示或统计结果时切断关联，训练损失应保留关联。' },
    ], pitfalls: ['通常每次迭代重新构建计算图，不重复使用已释放的图。', 'grad 为 None 与数值为零含义不同。'], sources: [autogradSource, { title: '动手学深度学习 · 自动微分', url: 'https://zh.d2l.ai/chapter_preliminaries/autograd.html' }],
  },
  'tensor-step': {
    summary: { operations: '依次清空梯度、前向计算、计算损失、反向传播、更新参数，再比较更新前后的损失。', concepts: '学习率控制更新步长；手动更新放在 `no_grad()` 中，每轮训练清空旧梯度。', formula: '`w ← w − η·∂L/∂w`；当 `L=(w−3)²` 时，`∂L/∂w=2(w−3)`。' },
    sections: [
      { title: '从导数得到更新方向', body: '对 loss=(w−3)²，导数是 2(w−3)。梯度下降按 w ← w−lr·grad 更新参数。w=0、lr=0.1 时导数为 −6，更新后 w=0.6。学习率控制步长，过大可能越过最低点并增大损失。', example: 'w = torch.tensor(1., requires_grad=True)\nloss = (w - 3).square()\nloss.backward()\nprint(w.grad)  # -4', question: '此时以学习率 0.1 更新，新的 w 与损失各是多少？', answer: '示例 w=1，梯度为 2(1−3)=−4。更新后 w=1−0.1×(−4)=1.4；重新计算损失得到 (1.4−3)²=2.56，比原来的 4 更小。浮点计算结果可能有微小误差。' },
      { title: '完整迭代的五个环节', body: '每轮依次清空梯度、前向计算、计算损失、反向传播、更新参数。手动更新放在 no_grad() 中，不把更新操作加入下一轮的计算图。更新后重新计算损失，才能判断这一步是否有效。重复两轮可以暴露忘记清空梯度的问题。', example: 'optimizer = torch.optim.SGD([w], lr=0.1)\noptimizer.zero_grad()\nloss = (w - 3).square()\nloss.backward()\noptimizer.step()', question: '如果不清空梯度，第二次更新为什么会偏离预期？', answer: 'backward() 默认把新梯度加到已有 grad 上。如果上一轮梯度没有清空，第二轮更新会使用“旧梯度＋当前梯度”，而不是当前参数位置的梯度。普通逐步训练应每轮清空；有意做梯度累积时则需要另外控制累积与更新时机。' },
    ], pitfalls: ['更新参数时关闭梯度记录，前向训练时保留记录。', '测试数值变化与损失变化，不只判断代码是否能运行。'], sources: [{ title: 'PyTorch 官方 · 优化循环', url: 'https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html' }, autogradSource],
  },
}
