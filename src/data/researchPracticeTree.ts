import { TENSOR_LESSONS } from './researchCurriculum'
export interface ResearchPracticeNode {
  id: string; name: string; summary: string; prerequisites: string[]
  kind: 'lesson' | 'planned' | 'project'; moduleId?: string
}
export interface ResearchPracticeArea { name: string; summary: string; nodes: ResearchPracticeNode[] }
export interface ResearchPracticeStage { id: string; name: string; areas: ResearchPracticeArea[] }
const planned = (id: string, name: string, summary: string, prerequisites: string[]): ResearchPracticeNode => ({ id, name, summary, prerequisites, kind: 'planned' })
const project = (id: string, name: string, summary: string, prerequisites: string[], moduleId: string): ResearchPracticeNode => ({ id, name, summary, prerequisites, moduleId, kind: 'project' })
export const RESEARCH_PRACTICE_STAGES: ResearchPracticeStage[] = [
  { id: 'foundation', name: '基础', areas: [
    { name: 'Tensor 与基础训练操作', summary: '先理解数据、形状与梯度，再完成一次参数更新。', nodes: TENSOR_LESSONS.map(lesson => ({ id: lesson.id, name: lesson.name, summary: lesson.objective, prerequisites: lesson.prerequisites, kind: 'lesson' })) },
    { name: '科研基础与工程方法', summary: '数学、工具、训练与实验记录，课程内容逐步补齐。', nodes: [
      planned('foundations', '数学与科研工具', '线性代数、概率、NumPy / Pandas 与版本管理', []),
      planned('deep-learning', '训练基础', '损失、优化器、学习率与训练验证循环', ['tensor-step']),
      planned('debug', '调试与工程优化', '梯度、数值稳定性、显存与运行效率', ['tensor-step']),
      planned('evaluation', '实验与评价方法', '数据划分、多种子、消融与实验记录', ['deep-learning']),
    ] },
  ] },
  { id: 'applications', name: '模型应用领域', areas: [
    { name: 'CNN · 图像分类', summary: '卷积操作、模型搭建与分类实验放在同一个区域。', nodes: [
      planned('cnn-convolution', '卷积与特征图', '观察卷积核如何提取局部特征', ['tensor-step']),
      planned('cnn-network', '池化与 CNN 结构', '理解空间尺寸变化与分类网络组成', ['cnn-convolution']),
      project('project-vision', 'CNN 图像分类大项目', '在小规模图像数据上训练 baseline，观察学习曲线并分析预测错误', ['cnn-network', 'deep-learning'], 'vision'),
    ] },
    { name: '表格数据 · 机器学习', summary: '数据处理、经典模型与对比实验。', nodes: [
      planned('ml-data', '数据处理与划分', '训练集、验证集、特征处理与数据泄漏', ['foundations']),
      planned('ml-models', '经典模型与比较', '从线性模型开始，理解模型选择与评价', ['ml-data']),
      project('project-machine-learning', '表格数据建模大项目', '建立一个可复现的分类或回归 baseline，并比较不同模型', ['ml-models'], 'machine-learning'),
    ] },
  ] },
  { id: 'algorithms', name: '算法', areas: [
    { name: 'Attention 与 Transformer', summary: '注意力计算、位置与多头机制集中学习，再搭建小模型。', nodes: [
      planned('attention-core', '注意力计算', 'Q/K/V、点积与权重分布', ['tensor-step']),
      planned('transformer-block', 'Transformer 模块', '多头注意力、位置编码与残差连接', ['attention-core', 'deep-learning']),
      project('project-transformer', '小型 Transformer 大项目', '训练一个小规模序列模型，观察注意力与预测结果', ['transformer-block'], 'transformer'),
    ] },
    { name: '大语言模型适配', summary: '语言建模、参数高效适配与检索增强放在一个区域。', nodes: [
      planned('llm-basics', 'Tokenizer 与语言建模', 'Token、上下文与预训练任务', ['transformer-block']),
      planned('llm-adaptation', 'PEFT 与 RAG', '适配模型与接入外部知识的基本方法', ['llm-basics']),
      project('project-llm', '语言模型适配大项目', '按计算预算选择小模型适配或检索增强实验，记录效果与误差', ['llm-adaptation'], 'llm'),
    ] },
    { name: 'Diffusion', summary: '围绕加噪、去噪和采样组织一个完整算法区域。', nodes: [
      planned('diffusion-noise', '加噪与去噪目标', '理解噪声过程与模型学习的目标', ['tensor-step', 'deep-learning']),
      planned('diffusion-sampling', '采样与条件控制', '比较采样步骤与生成结果', ['diffusion-noise']),
      project('project-generative', '小型 Diffusion 大项目', '从合成数据或小图像开始，观察训练损失与采样效果', ['diffusion-sampling'], 'generative'),
    ] },
    { name: '独立研究与其他方向', summary: '为后续论文复现、图网络、强化学习等研究留出位置。', nodes: [
      planned('research', '论文复现与研究设计', '从 baseline 到假设、实验与科研写作', ['evaluation']),
      planned('advanced', '高级研究方向', '图网络、强化学习、多模态与 Agent', ['research']),
    ] },
  ] },
]
export const RESEARCH_PRACTICE_NODES = RESEARCH_PRACTICE_STAGES.flatMap(stage => stage.areas.flatMap(area => area.nodes))
export function practiceNodeComplete(id: string, reviewedLessons: string[], reviewedNodes: string[], skippedNodes: string[]) {
  return reviewedLessons.includes(id) || reviewedNodes.includes(id) || skippedNodes.includes(id)
}
export function practiceNodeLocked(node: ResearchPracticeNode, reviewedLessons: string[], reviewedNodes: string[], skippedNodes: string[]) {
  const complete = (id: string) => practiceNodeComplete(id, reviewedLessons, reviewedNodes, skippedNodes)
  return !complete(node.id) && !node.prerequisites.every(complete)
}
