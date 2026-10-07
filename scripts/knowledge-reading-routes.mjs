// Verified official detail pages. Route by topic first, then chapter; never use a site home page.
export function installReadingSources(sources){
 const rows=[
 ['py-intro','Python：变量、数字与字符串','https://docs.python.org/zh-cn/3/tutorial/introduction.html','中文'],
 ['py-data','Python：列表、元组、集合与字典','https://docs.python.org/zh-cn/3/tutorial/datastructures.html','中文'],
 ['py-flow','Python：条件、循环与函数','https://docs.python.org/zh-cn/3/tutorial/controlflow.html','中文'],
 ['py-modules','Python：模块与导入','https://docs.python.org/zh-cn/3/tutorial/modules.html','中文'],
 ['py-files','Python：文件读写与格式化','https://docs.python.org/zh-cn/3/tutorial/inputoutput.html','中文'],
 ['py-errors','Python：错误与异常处理','https://docs.python.org/zh-cn/3/tutorial/errors.html','中文'],
 ['py-classes','Python：类、实例与作用域','https://docs.python.org/zh-cn/3/tutorial/classes.html','中文'],
 ['py-copy','Python：浅复制与深复制','https://docs.python.org/zh-cn/3/library/copy.html','中文'],
 ['py-random','Python random：随机采样与状态','https://docs.python.org/zh-cn/3/library/random.html','中文'],
 ['py-json','Python：JSON 编码与解码','https://docs.python.org/zh-cn/3/library/json.html','中文'],
 ['shell','MIT：终端与 Shell 操作','https://missing.csail.mit.edu/2020/course-shell/','英文'],
 ['editor','MIT：编辑器与代码编辑','https://missing.csail.mit.edu/2020/editors/','英文'],
 ['debug','MIT：调试与性能分析','https://missing.csail.mit.edu/2020/debugging-profiling/','英文'],
 ['git-detail','MIT：Git 版本管理与差异检查','https://missing.csail.mit.edu/2020/version-control/','英文'],
 ['math-linear','动手学深度学习：向量、矩阵与线性代数','https://d2l.ai/chapter_preliminaries/linear-algebra.html','英文'],
 ['math-calculus','动手学深度学习：导数与微积分','https://d2l.ai/chapter_preliminaries/calculus.html','英文'],
 ['math-prob','动手学深度学习：概率与统计','https://d2l.ai/chapter_preliminaries/probability.html','英文'],
 ['math-info','动手学深度学习：信息论','https://d2l.ai/chapter_appendix-mathematics-for-deep-learning/information-theory.html','英文'],
 ['book-linear','Deep Learning：线性代数详情章','https://www.deeplearningbook.org/contents/linear_algebra.html','英文'],
 ['book-prob','Deep Learning：概率与信息论详情章','https://www.deeplearningbook.org/contents/prob.html','英文'],
 ['book-numerical','Deep Learning：数值计算与优化详情章','https://www.deeplearningbook.org/contents/numerical.html','英文'],
 ['np-index','NumPy：数组索引与切片','https://numpy.org/doc/stable/user/basics.indexing.html','英文'],
 ['np-broadcast','NumPy：广播规则','https://numpy.org/doc/stable/user/basics.broadcasting.html','英文'],
 ['np-random','NumPy：随机生成器与采样','https://numpy.org/doc/stable/reference/random/generator.html','英文'],
 ['pd-table','pandas：表格与 DataFrame','https://pandas.pydata.org/docs/getting_started/intro_tutorials/01_table_oriented.html','英文'],
 ['pd-read','pandas：读取与写入表格','https://pandas.pydata.org/docs/getting_started/intro_tutorials/02_read_write.html','英文'],
 ['pd-select','pandas：选择行列与条件过滤','https://pandas.pydata.org/docs/getting_started/intro_tutorials/03_subset_data.html','英文'],
 ['plot-detail','Matplotlib：Pyplot 绘图例子','https://matplotlib.org/stable/tutorials/pyplot.html','英文'],
 ['torch-grad','PyTorch：自动微分与计算图','https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html','英文'],
 ['torch-train','PyTorch：损失、优化与训练循环','https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html','英文'],
 ['torch-model','PyTorch：构建神经网络','https://docs.pytorch.org/tutorials/beginner/basics/buildmodel_tutorial.html','英文'],
 ['torch-data','PyTorch：Dataset 与 DataLoader','https://docs.pytorch.org/tutorials/beginner/basics/data_tutorial.html','英文'],
 ['sk-linear','scikit-learn：线性回归、逻辑回归与正则化','https://scikit-learn.org/stable/modules/linear_model.html','英文'],
 ['sk-cv','scikit-learn：数据划分与交叉验证','https://scikit-learn.org/stable/modules/cross_validation.html','英文'],
 ['sk-cluster','scikit-learn：聚类算法与评测','https://scikit-learn.org/stable/modules/clustering.html','英文'],
 ['sk-decomp','scikit-learn：矩阵分解与降维','https://scikit-learn.org/stable/modules/decomposition.html','英文'],
 ['sk-pitfalls','scikit-learn：预处理与数据泄漏陷阱','https://scikit-learn.org/stable/common_pitfalls.html','英文'],
 ['sk-calibration','scikit-learn：概率校准','https://scikit-learn.org/stable/modules/calibration.html','英文'],
 ['sk-tree','scikit-learn：决策树的训练与解释','https://scikit-learn.org/stable/modules/tree.html','英文'],
 ['sk-ensemble','scikit-learn：随机森林与集成方法','https://scikit-learn.org/stable/modules/ensemble.html','英文'],
 ['cv-conv','CS231n：卷积、池化与卷积网络','https://cs231n.github.io/convolutional-networks/','英文'],
 ['cv-transfer','CS231n：迁移学习与微调','https://cs231n.github.io/transfer-learning/','英文'],
 ['hf-token','Hugging Face：分词器与 Token','https://huggingface.co/learn/llm-course/en/chapter2/4','英文'],
 ['hf-finetune','Hugging Face：预训练模型微调','https://huggingface.co/learn/llm-course/en/chapter3/1','英文'],
 ['attention','动手学深度学习：Query、Key、Value','https://d2l.ai/chapter_attention-mechanisms-and-transformers/queries-keys-values.html','英文'],
 ['multihead','动手学深度学习：多头注意力','https://d2l.ai/chapter_attention-mechanisms-and-transformers/multihead-attention.html','英文'],
 ['transformer','动手学深度学习：Transformer 结构','https://d2l.ai/chapter_attention-mechanisms-and-transformers/transformer.html','英文'],
 ['dqn','Hugging Face：Deep Q-Network','https://huggingface.co/learn/deep-rl-course/en/unit3/deep-q-network','英文'],
 ['ppo','Hugging Face：PPO 裁剪目标','https://huggingface.co/learn/deep-rl-course/en/unit8/clipped-surrogate-objective','英文'],
 ['gnn','PyTorch Geometric：消息传递网络的实现','https://pytorch-geometric.readthedocs.io/en/latest/tutorial/create_gnn.html','英文'],
 ['fed-strategy','Flower：联邦策略与 FedAvg 实现','https://flower.ai/docs/framework/tutorial-series-use-a-federated-learning-strategy-pytorch.html','英文'],
 ['quantization','Hugging Face：8 位与 4 位量化实现','https://huggingface.co/docs/transformers/en/quantization/bitsandbytes','英文'],
 ['distillation','知识蒸馏：原论文详情页','https://arxiv.org/abs/1503.02531','英文'],
 ]
 for(const [id,title,url,language] of rows)sources[id]={title,url,language,level:'详情章节',checkedAt:'2026-10-06'}
 // Replace older generic fallbacks as well, so no catalog card points to a book/site home.
 for(const [id,replacement] of Object.entries({python:'py-intro',tools:'shell',git:'git-detail',linear:'book-linear',calculus:'math-calculus',stats:'math-prob',d2l:'math-linear',dlbook:'book-prob',pandas:'pd-table',plots:'plot-detail',sklearn:'sk-cv',torch:'torch-train',vision:'cv-conv'}))sources[id]={...sources[replacement]}
 sources.simclr={...sources.simclr,title:'SimCLR：原论文详情页',url:'https://arxiv.org/abs/2002.05709'}
 sources.monai={...sources.monai,title:'MONAI：3D 脾脏分割完整实验',url:'https://github.com/Project-MONAI/tutorials/blob/main/3d_segmentation/spleen_segmentation_3d.ipynb'}
}

export function detailSourceIds(module,group,topic){
 const index=module.groups.indexOf(group),name=topic?.name??''
 // Explicit topic exceptions prevent unrelated chapter recommendations (e.g. random in Git).
 if(/随机数|随机种子|随机状态/.test(name))return ['py-random','np-random']
 if(/随机张量/.test(name))return ['tensor','np-random']
 if(/随机森林|集成方法|集成学习/.test(name))return ['sk-ensemble']
 if(/决策树/.test(name))return ['sk-tree']
 if(module.id==='C00'&&/JSON|json/.test(name))return ['py-json']
 if(module.id==='C01'&&/文件|编码|with /.test(name))return ['py-files','paths']
 if(module.id==='C01'&&/导入|模块|import/.test(name))return ['py-modules']
 if(module.id==='C00')return [['paths','shell'],['shell','py-modules'],['editor','py-modules'],['venv'],['venv','torch-model'],['git-detail','py-files']][index]
 if(module.id==='C01')return [['py-intro'],['py-data','py-intro'],['py-flow'],['py-flow','py-classes'],['py-modules','py-files'],['py-errors'],['py-classes'],['py-copy','py-modules']][index]
 if(module.id==='C02'){
  if(group.id==='C02-g01-part-1')return ['py-intro']
  if(group.id==='C02-g01-part-2')return ['math-linear','math-prob']
  if(group.id==='C02-g01-part-3')return ['math-calculus','plot-detail']
  if(group.id.startsWith('C02-linear'))return index>=6?['book-linear','sk-decomp']:['math-linear','numpy']
  if(group.id.startsWith('C02-g03'))return ['math-calculus','book-numerical']
  if(group.id.startsWith('C02-g04'))return ['math-prob','book-prob']
  if(group.id.startsWith('C02-g05'))return ['scipy','math-prob']
  return ['math-info','book-prob']
 }
 if(module.id==='C03')return [['numpy'],['np-index','numpy'],['np-broadcast','numpy'],['pd-table'],['pd-read','pd-select'],['preprocess','sk-pitfalls'],['sk-cv','sk-pitfalls'],['plot-detail']][index]
 if(module.id==='C04')return index>=6?['torch-grad','torch-train']:['tensor',...(index===4?['np-broadcast','math-linear']:[])]
 if(module.id==='C05')return [['sk-linear','sk-cv'],['sk-cv','sk-pitfalls'],['sk-linear','metrics'],['sk-linear','metrics'],['sk-linear','sk-pitfalls'],['sk-tree','sk-ensemble'],['sk-cluster','sk-decomp'],['sk-cv'],['metrics'],['metrics','sk-cv']][index]
 if(module.id==='C06')return index<2?['torch-model']:index===3?['torch-grad']:['torch-train']
 if(module.id==='C07')return [['torch-data'],['torch-train'],['py-json','git-detail'],['checkpoint'],['git-detail','py-random'],['debug','py-errors'],['profiler','amp']][index]
 if(module.id==='C08')return index===0?['debug','py-errors']:index===1?['tensor','book-numerical']:index===2?['sk-pitfalls','torch-train']:index===3?['torch-grad','torch-train']:index===4?['torch-train']:index===5?['metrics','plot-detail']:index===7?['scipy','checklist']:['checklist','sk-cv']
 if(module.id==='C09')return ['paper-reading','checklist']
 if(module.id==='E01')return [['hf-token'],['nlp'],['attention'],['multihead','transformer'],['hf-finetune','transformer'],['metrics','hf-finetune']][index]
 if(module.id==='E02')return [['cv-conv'],['cv-transfer'],['cv-conv','metrics'],['transformer','cv-transfer']][index]
 if(module.id==='E03')return ['simclr','sk-decomp']
 if(module.id==='E04')return ['ddpm','diffusion']
 if(module.id==='E05')return ['clip',...(index===2?['transformer']:[])]
 if(module.id==='E06')return index===0?['graph']:index===1?['gnn']:['gnn','metrics']
 if(module.id==='E07')return index===0?['gym','rl']:index===1?['dqn','gym']:['ppo','gym']
 if(module.id==='E08')return index===2?['agent','security']:['rag','security']
 if(module.id==='E09')return index===0?['profiler']:index===1?['amp','profiler']:['quantization','distillation']
 if(module.id==='E10')return index===0?['metrics','scipy']:index===1?['sk-calibration','sk-pitfalls']:['captum','security']
 if(module.id==='E11')return ['monai','metrics']
 if(module.id==='E12')return index===0?['flower']:['fed-strategy','checklist']
 throw Error(`Missing reading route: ${group.id}`)
}
