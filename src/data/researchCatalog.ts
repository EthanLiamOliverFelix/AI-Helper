// Names-only curriculum placeholders. Existing lessons and learner progress remain separate.
export interface CurriculumTopic { id: string; name: string; kind?: 'core' | 'optional' | 'advanced' }
export interface CurriculumGroup { id: string; name: string; topics: CurriculumTopic[] }
export interface CurriculumModule { id: string; name: string; stage: 'common' | 'extension'; groups: CurriculumGroup[] }
export const CURRICULUM_STAGES = [{ id: 'common', name: '基础通用知识' }, { id: 'extension', name: '拓展方向' }] as const
export const CURRICULUM_MODULES: CurriculumModule[] = [
  {
    "id": "C00",
    "name": "计算机与实验工具入门",
    "stage": "common",
    "groups": [
      {
        "id": "C00-chapter-01",
        "name": "文件与路径",
        "topics": [
          {
            "id": "C00-g01-01",
            "name": "文件"
          },
          {
            "id": "C00-g01-02",
            "name": "文件夹"
          },
          {
            "id": "C00-g01-03",
            "name": "文件扩展名"
          },
          {
            "id": "C00-g01-04",
            "name": "文本文件与二进制文件"
          },
          {
            "id": "C00-g01-05",
            "name": "绝对路径"
          },
          {
            "id": "C00-g01-06",
            "name": "相对路径"
          },
          {
            "id": "C00-g01-07",
            "name": "当前工作目录"
          }
        ]
      },
      {
        "id": "C00-chapter-02",
        "name": "程序与终端",
        "topics": [
          {
            "id": "C00-g01-08",
            "name": "程序与进程"
          },
          {
            "id": "C00-g01-09",
            "name": "程序输入"
          },
          {
            "id": "C00-g01-10",
            "name": "标准输出"
          },
          {
            "id": "C00-g01-11",
            "name": "错误输出"
          },
          {
            "id": "C00-g01-12",
            "name": "终端"
          },
          {
            "id": "C00-g01-13",
            "name": "进入目录"
          },
          {
            "id": "C00-g01-14",
            "name": "运行脚本"
          }
        ]
      },
      {
        "id": "C00-chapter-03",
        "name": "编辑器与代码运行",
        "topics": [
          {
            "id": "C00-g01-15",
            "name": "停止程序"
          },
          {
            "id": "C00-g01-16",
            "name": "保存代码"
          },
          {
            "id": "C00-g01-17",
            "name": "代码缩进"
          }
        ]
      },
      {
        "id": "C00-chapter-04",
        "name": "Python 环境与依赖",
        "topics": [
          {
            "id": "C00-g01-18",
            "name": "错误行号"
          },
          {
            "id": "C00-g01-19",
            "name": "Python 解释器"
          },
          {
            "id": "C00-g01-20",
            "name": "第三方包"
          }
        ]
      },
      {
        "id": "C00-chapter-05",
        "name": "硬件与项目结构",
        "topics": [
          {
            "id": "C00-g01-21",
            "name": "虚拟环境"
          },
          {
            "id": "C00-g01-22",
            "name": "CPU"
          },
          {
            "id": "C00-g01-23",
            "name": "GPU"
          },
          {
            "id": "C00-g01-24",
            "name": "内存"
          },
          {
            "id": "C00-g01-25",
            "name": "显存"
          },
          {
            "id": "C00-g01-26",
            "name": "项目目录"
          }
        ]
      },
      {
        "id": "C00-chapter-06",
        "name": "版本管理与实验记录",
        "topics": [
          {
            "id": "C00-g01-27",
            "name": "环境依赖文件"
          },
          {
            "id": "C00-g01-28",
            "name": "Git 仓库"
          },
          {
            "id": "C00-g01-29",
            "name": "Git 提交"
          },
          {
            "id": "C00-g01-30",
            "name": "查看代码差异"
          },
          {
            "id": "C00-g01-31",
            "name": "恢复修改"
          },
          {
            "id": "C00-g01-32",
            "name": "随机数"
          },
          {
            "id": "C00-g01-33",
            "name": "随机种子"
          },
          {
            "id": "C00-g01-34",
            "name": "版本记录与备份"
          }
        ]
      }
    ]
  },
  {
    "id": "C01",
    "name": "Python 编程基础",
    "stage": "common",
    "groups": [
      {
        "id": "C01-chapter-01",
        "name": "变量、类型与表达式",
        "topics": [
          {
            "id": "C01-g01-01",
            "name": "变量"
          },
          {
            "id": "C01-g01-02",
            "name": "赋值"
          },
          {
            "id": "C01-g01-03",
            "name": "整数"
          },
          {
            "id": "C01-g01-04",
            "name": "浮点数"
          },
          {
            "id": "C01-g01-05",
            "name": "布尔值"
          },
          {
            "id": "C01-g01-06",
            "name": "字符串"
          },
          {
            "id": "C01-g01-07",
            "name": "算术运算符"
          },
          {
            "id": "C01-g01-08",
            "name": "比较运算符"
          },
          {
            "id": "C01-g01-09",
            "name": "逻辑运算"
          },
          {
            "id": "C01-g01-10",
            "name": "运算顺序"
          }
        ]
      },
      {
        "id": "C01-chapter-02",
        "name": "容器与索引",
        "topics": [
          {
            "id": "C01-g01-11",
            "name": "列表"
          },
          {
            "id": "C01-g01-12",
            "name": "元组"
          },
          {
            "id": "C01-g01-13",
            "name": "字典"
          },
          {
            "id": "C01-g01-14",
            "name": "集合"
          },
          {
            "id": "C01-g01-15",
            "name": "可变对象"
          },
          {
            "id": "C01-g01-16",
            "name": "索引"
          },
          {
            "id": "C01-g01-17",
            "name": "负索引"
          },
          {
            "id": "C01-g01-18",
            "name": "切片"
          },
          {
            "id": "C01-g01-19",
            "name": "遍历"
          }
        ]
      },
      {
        "id": "C01-chapter-03",
        "name": "条件与循环",
        "topics": [
          {
            "id": "C01-g01-20",
            "name": "条件判断"
          },
          {
            "id": "C01-g01-21",
            "name": "循环"
          },
          {
            "id": "C01-g01-22",
            "name": "终止循环"
          }
        ]
      },
      {
        "id": "C01-chapter-04",
        "name": "函数与作用域",
        "topics": [
          {
            "id": "C01-g01-23",
            "name": "函数"
          },
          {
            "id": "C01-g01-24",
            "name": "函数参数"
          },
          {
            "id": "C01-g01-25",
            "name": "默认参数"
          },
          {
            "id": "C01-g01-26",
            "name": "返回值"
          },
          {
            "id": "C01-g01-27",
            "name": "局部变量"
          },
          {
            "id": "C01-g01-28",
            "name": "模块"
          }
        ]
      },
      {
        "id": "C01-chapter-05",
        "name": "模块与文件操作",
        "topics": [
          {
            "id": "C01-g01-29",
            "name": "import"
          },
          {
            "id": "C01-g01-30",
            "name": "脚本入口"
          },
          {
            "id": "C01-g01-31",
            "name": "文件读取"
          },
          {
            "id": "C01-g01-32",
            "name": "文件写入"
          },
          {
            "id": "C01-g01-33",
            "name": "文本编码"
          },
          {
            "id": "C01-g01-34",
            "name": "CSV"
          },
          {
            "id": "C01-g01-35",
            "name": "JSON"
          }
        ]
      },
      {
        "id": "C01-chapter-06",
        "name": "异常与检查",
        "topics": [
          {
            "id": "C01-g01-36",
            "name": "异常"
          },
          {
            "id": "C01-g01-37",
            "name": "Traceback"
          },
          {
            "id": "C01-g01-38",
            "name": "断言"
          }
        ]
      },
      {
        "id": "C01-chapter-07",
        "name": "对象与类",
        "topics": [
          {
            "id": "C01-g01-39",
            "name": "对象"
          },
          {
            "id": "C01-g01-40",
            "name": "类"
          },
          {
            "id": "C01-g01-41",
            "name": "属性"
          },
          {
            "id": "C01-g01-42",
            "name": "方法"
          },
          {
            "id": "C01-g01-43",
            "name": "初始化方法"
          },
          {
            "id": "C01-g01-44",
            "name": "继承"
          },
          {
            "id": "C01-g01-45",
            "name": "对象引用"
          }
        ]
      },
      {
        "id": "C01-chapter-08",
        "name": "引用、复制与代码组织",
        "topics": [
          {
            "id": "C01-g01-46",
            "name": "浅复制与深复制"
          },
          {
            "id": "C01-g01-47",
            "name": "边界输入"
          },
          {
            "id": "C01-g01-48",
            "name": "类型标注"
          },
          {
            "id": "C01-g01-49",
            "name": "函数拆分"
          }
        ]
      }
    ]
  },
  {
    "id": "C02",
    "name": "数学基础",
    "stage": "common",
    "groups": [
      {
        "id": "C02-g01-part-1",
        "name": "数与基本运算",
        "topics": [
          {
            "id": "C02-g01-01",
            "name": "正负数"
          },
          {
            "id": "C02-g01-02",
            "name": "分数"
          },
          {
            "id": "C02-g01-03",
            "name": "小数"
          },
          {
            "id": "C02-g01-04",
            "name": "比例"
          },
          {
            "id": "C02-g01-05",
            "name": "百分比"
          },
          {
            "id": "C02-g01-06",
            "name": "绝对值"
          },
          {
            "id": "C02-g01-07",
            "name": "幂"
          },
          {
            "id": "C02-g01-08",
            "name": "平方根"
          },
          {
            "id": "C02-g01-09",
            "name": "指数"
          },
          {
            "id": "C02-g01-10",
            "name": "对数"
          }
        ]
      },
      {
        "id": "C02-g01-part-2",
        "name": "数学符号与表达式",
        "topics": [
          {
            "id": "C02-g01-11",
            "name": "变量与常量"
          },
          {
            "id": "C02-g01-12",
            "name": "等式"
          },
          {
            "id": "C02-g01-13",
            "name": "不等式"
          },
          {
            "id": "C02-g01-14",
            "name": "求和符号"
          },
          {
            "id": "C02-g01-15",
            "name": "上下标"
          },
          {
            "id": "C02-g01-16",
            "name": "集合"
          }
        ]
      },
      {
        "id": "C02-g01-part-3",
        "name": "函数与图像",
        "topics": [
          {
            "id": "C02-g01-17",
            "name": "区间"
          },
          {
            "id": "C02-g01-18",
            "name": "函数"
          },
          {
            "id": "C02-g01-19",
            "name": "定义域"
          },
          {
            "id": "C02-g01-20",
            "name": "值域"
          },
          {
            "id": "C02-g01-21",
            "name": "函数图像"
          },
          {
            "id": "C02-g01-22",
            "name": "一次函数"
          },
          {
            "id": "C02-g01-23",
            "name": "二次函数"
          },
          {
            "id": "C02-g01-24",
            "name": "复合函数"
          }
        ]
      },
      {
        "id": "C02-linear-01",
        "name": "向量与空间表示",
        "topics": [
          {
            "id": "C02-g02-01",
            "name": "标量"
          },
          {
            "id": "C02-g02-02",
            "name": "向量"
          },
          {
            "id": "C02-g02-03",
            "name": "矩阵"
          },
          {
            "id": "C02-g02-04",
            "name": "张量"
          },
          {
            "id": "C02-g02-05",
            "name": "向量分量"
          },
          {
            "id": "C02-g02-06",
            "name": "行向量"
          },
          {
            "id": "C02-g02-07",
            "name": "列向量"
          },
          {
            "id": "C02-g02-08",
            "name": "向量维度"
          },
          {
            "id": "C02-g02-09",
            "name": "向量加减"
          },
          {
            "id": "C02-g02-10",
            "name": "数乘"
          }
        ]
      },
      {
        "id": "C02-linear-02",
        "name": "向量运算与距离",
        "topics": [
          {
            "id": "C02-g02-11",
            "name": "线性组合"
          },
          {
            "id": "C02-g02-12",
            "name": "内积"
          },
          {
            "id": "C02-g02-13",
            "name": "夹角"
          },
          {
            "id": "C02-g02-14",
            "name": "余弦相似度"
          },
          {
            "id": "C02-g02-15",
            "name": "向量范数"
          },
          {
            "id": "C02-g02-16",
            "name": "距离"
          }
        ]
      },
      {
        "id": "C02-linear-03",
        "name": "矩阵与基本运算",
        "topics": [
          {
            "id": "C02-g02-17",
            "name": "矩阵元素"
          },
          {
            "id": "C02-g02-18",
            "name": "矩阵的行与列"
          },
          {
            "id": "C02-g02-19",
            "name": "矩阵形状"
          },
          {
            "id": "C02-g02-20",
            "name": "矩阵转置"
          },
          {
            "id": "C02-g02-21",
            "name": "矩阵加减"
          },
          {
            "id": "C02-g02-22",
            "name": "矩阵逐元素乘法"
          },
          {
            "id": "C02-g02-23",
            "name": "矩阵乘法"
          },
          {
            "id": "C02-g02-24",
            "name": "矩阵乘法顺序"
          },
          {
            "id": "C02-g02-25",
            "name": "矩阵乘法结合律"
          },
          {
            "id": "C02-g02-26",
            "name": "矩阵乘法不可交换性"
          },
          {
            "id": "C02-g02-27",
            "name": "零矩阵"
          },
          {
            "id": "C02-g02-28",
            "name": "单位矩阵"
          },
          {
            "id": "C02-g02-29",
            "name": "对角矩阵"
          }
        ]
      },
      {
        "id": "C02-linear-04",
        "name": "线性方程与向量空间",
        "topics": [
          {
            "id": "C02-g02-30",
            "name": "线性方程组"
          },
          {
            "id": "C02-g02-31",
            "name": "线性变换"
          },
          {
            "id": "C02-g02-32",
            "name": "线性相关"
          },
          {
            "id": "C02-g02-33",
            "name": "线性无关"
          },
          {
            "id": "C02-g02-34",
            "name": "基"
          },
          {
            "id": "C02-g02-35",
            "name": "子空间"
          },
          {
            "id": "C02-g02-36",
            "name": "矩阵秩"
          }
        ]
      },
      {
        "id": "C02-linear-05",
        "name": "正交、投影与逆矩阵",
        "topics": [
          {
            "id": "C02-g02-37",
            "name": "正交"
          },
          {
            "id": "C02-g02-38",
            "name": "投影"
          },
          {
            "id": "C02-g02-39",
            "name": "逆矩阵"
          },
          {
            "id": "C02-g02-40",
            "name": "可逆条件"
          }
        ]
      },
      {
        "id": "C02-linear-06",
        "name": "特征值与对角化",
        "topics": [
          {
            "id": "C02-g02-41",
            "name": "特征值"
          },
          {
            "id": "C02-g02-42",
            "name": "特征向量"
          },
          {
            "id": "C02-g02-43",
            "name": "对角化"
          },
          {
            "id": "C02-g02-44",
            "name": "对角化成立条件"
          },
          {
            "id": "C02-g02-45",
            "name": "对称矩阵"
          },
          {
            "id": "C02-g02-46",
            "name": "正定矩阵"
          },
          {
            "id": "C02-g02-47",
            "name": "半正定矩阵"
          }
        ]
      },
      {
        "id": "C02-linear-07",
        "name": "矩阵分解与降维",
        "topics": [
          {
            "id": "C02-g02-48",
            "name": "SVD"
          },
          {
            "id": "C02-g02-49",
            "name": "低秩近似"
          },
          {
            "id": "C02-g02-50",
            "name": "PCA"
          }
        ]
      },
      {
        "id": "C02-g03-part-1",
        "name": "导数与求导规则",
        "topics": [
          {
            "id": "C02-g03-01",
            "name": "变化率"
          },
          {
            "id": "C02-g03-02",
            "name": "极限"
          },
          {
            "id": "C02-g03-03",
            "name": "导数"
          },
          {
            "id": "C02-g03-04",
            "name": "常见函数求导"
          },
          {
            "id": "C02-g03-05",
            "name": "求导加法规则"
          },
          {
            "id": "C02-g03-06",
            "name": "求导乘法规则"
          },
          {
            "id": "C02-g03-07",
            "name": "链式法则"
          }
        ]
      },
      {
        "id": "C02-g03-part-2",
        "name": "多变量微分与优化",
        "topics": [
          {
            "id": "C02-g03-08",
            "name": "多变量函数"
          },
          {
            "id": "C02-g03-09",
            "name": "偏导数"
          },
          {
            "id": "C02-g03-10",
            "name": "梯度"
          },
          {
            "id": "C02-g03-11",
            "name": "方向导数"
          },
          {
            "id": "C02-g03-12",
            "name": "局部最小值"
          },
          {
            "id": "C02-g03-13",
            "name": "驻点"
          },
          {
            "id": "C02-g03-14",
            "name": "梯度下降"
          },
          {
            "id": "C02-g03-15",
            "name": "学习率"
          },
          {
            "id": "C02-g03-16",
            "name": "一阶 Taylor 近似"
          }
        ]
      },
      {
        "id": "C02-g03-part-3",
        "name": "积分与高阶导数",
        "topics": [
          {
            "id": "C02-g03-17",
            "name": "积分"
          },
          {
            "id": "C02-g03-18",
            "name": "概率密度积分"
          },
          {
            "id": "C02-g03-19",
            "name": "Jacobian"
          },
          {
            "id": "C02-g03-20",
            "name": "Hessian"
          },
          {
            "id": "C02-g03-21",
            "name": "曲率"
          }
        ]
      },
      {
        "id": "C02-g04-part-1",
        "name": "随机试验与随机变量",
        "topics": [
          {
            "id": "C02-g04-01",
            "name": "随机试验"
          },
          {
            "id": "C02-g04-02",
            "name": "事件"
          },
          {
            "id": "C02-g04-03",
            "name": "概率"
          },
          {
            "id": "C02-g04-04",
            "name": "样本空间"
          },
          {
            "id": "C02-g04-05",
            "name": "随机变量"
          },
          {
            "id": "C02-g04-06",
            "name": "离散随机变量"
          },
          {
            "id": "C02-g04-07",
            "name": "连续随机变量"
          }
        ]
      },
      {
        "id": "C02-g04-part-2",
        "name": "概率分布与条件关系",
        "topics": [
          {
            "id": "C02-g04-08",
            "name": "概率质量函数"
          },
          {
            "id": "C02-g04-09",
            "name": "概率密度函数"
          },
          {
            "id": "C02-g04-10",
            "name": "累积分布函数"
          },
          {
            "id": "C02-g04-11",
            "name": "联合概率"
          },
          {
            "id": "C02-g04-12",
            "name": "边缘概率"
          },
          {
            "id": "C02-g04-13",
            "name": "条件概率"
          },
          {
            "id": "C02-g04-14",
            "name": "独立性"
          }
        ]
      },
      {
        "id": "C02-g04-part-3",
        "name": "贝叶斯推断",
        "topics": [
          {
            "id": "C02-g04-15",
            "name": "贝叶斯公式"
          },
          {
            "id": "C02-g04-16",
            "name": "先验"
          },
          {
            "id": "C02-g04-17",
            "name": "似然"
          },
          {
            "id": "C02-g04-18",
            "name": "后验"
          }
        ]
      },
      {
        "id": "C02-g04-part-4",
        "name": "期望与相关性",
        "topics": [
          {
            "id": "C02-g04-19",
            "name": "期望"
          },
          {
            "id": "C02-g04-20",
            "name": "方差"
          },
          {
            "id": "C02-g04-21",
            "name": "标准差"
          },
          {
            "id": "C02-g04-22",
            "name": "协方差"
          },
          {
            "id": "C02-g04-23",
            "name": "相关系数"
          }
        ]
      },
      {
        "id": "C02-g04-part-5",
        "name": "常见分布与采样",
        "topics": [
          {
            "id": "C02-g04-24",
            "name": "Bernoulli 分布"
          },
          {
            "id": "C02-g04-25",
            "name": "Categorical 分布"
          },
          {
            "id": "C02-g04-26",
            "name": "均匀分布"
          },
          {
            "id": "C02-g04-27",
            "name": "正态分布"
          },
          {
            "id": "C02-g04-28",
            "name": "随机采样"
          },
          {
            "id": "C02-g04-29",
            "name": "大数定律"
          },
          {
            "id": "C02-g04-30",
            "name": "中心极限定理"
          }
        ]
      },
      {
        "id": "C02-g05-part-1",
        "name": "样本与描述统计",
        "topics": [
          {
            "id": "C02-g05-01",
            "name": "总体"
          },
          {
            "id": "C02-g05-02",
            "name": "样本"
          },
          {
            "id": "C02-g05-03",
            "name": "参数"
          },
          {
            "id": "C02-g05-04",
            "name": "统计量"
          },
          {
            "id": "C02-g05-05",
            "name": "样本均值"
          },
          {
            "id": "C02-g05-06",
            "name": "中位数"
          },
          {
            "id": "C02-g05-07",
            "name": "分位数"
          },
          {
            "id": "C02-g05-08",
            "name": "样本方差"
          }
        ]
      },
      {
        "id": "C02-g05-part-2",
        "name": "估计量与参数估计",
        "topics": [
          {
            "id": "C02-g05-09",
            "name": "抽样误差"
          },
          {
            "id": "C02-g05-10",
            "name": "估计量"
          },
          {
            "id": "C02-g05-11",
            "name": "估计偏差"
          },
          {
            "id": "C02-g05-12",
            "name": "估计方差"
          },
          {
            "id": "C02-g05-13",
            "name": "点估计"
          },
          {
            "id": "C02-g05-14",
            "name": "区间估计"
          },
          {
            "id": "C02-g05-15",
            "name": "置信区间"
          },
          {
            "id": "C02-g05-16",
            "name": "最大似然估计"
          },
          {
            "id": "C02-g05-17",
            "name": "最大后验估计"
          }
        ]
      },
      {
        "id": "C02-g05-part-3",
        "name": "重采样与假设检验",
        "topics": [
          {
            "id": "C02-g05-18",
            "name": "Bootstrap"
          },
          {
            "id": "C02-g05-19",
            "name": "有放回采样"
          },
          {
            "id": "C02-g05-20",
            "name": "假设检验"
          },
          {
            "id": "C02-g05-21",
            "name": "零假设"
          },
          {
            "id": "C02-g05-22",
            "name": "备择假设"
          },
          {
            "id": "C02-g05-23",
            "name": "p 值"
          }
        ]
      },
      {
        "id": "C02-g05-part-4",
        "name": "检验错误与比较",
        "topics": [
          {
            "id": "C02-g05-24",
            "name": "第一类错误"
          },
          {
            "id": "C02-g05-25",
            "name": "第二类错误"
          },
          {
            "id": "C02-g05-26",
            "name": "效应量"
          },
          {
            "id": "C02-g05-27",
            "name": "配对比较"
          },
          {
            "id": "C02-g05-28",
            "name": "多重比较"
          },
          {
            "id": "C02-g05-29",
            "name": "统计显著性与实际价值"
          }
        ]
      },
      {
        "id": "C02-g06",
        "name": "信息论入门",
        "topics": [
          {
            "id": "C02-g06-01",
            "name": "自信息"
          },
          {
            "id": "C02-g06-02",
            "name": "熵"
          },
          {
            "id": "C02-g06-03",
            "name": "条件熵"
          },
          {
            "id": "C02-g06-04",
            "name": "交叉熵"
          },
          {
            "id": "C02-g06-05",
            "name": "KL 散度"
          },
          {
            "id": "C02-g06-06",
            "name": "KL 散度的非对称性"
          },
          {
            "id": "C02-g06-07",
            "name": "JS 散度"
          },
          {
            "id": "C02-g06-08",
            "name": "互信息"
          }
        ]
      }
    ]
  },
  {
    "id": "C03",
    "name": "数组、数据与图表",
    "stage": "common",
    "groups": [
      {
        "id": "C03-chapter-01",
        "name": "数组表示与创建",
        "topics": [
          {
            "id": "C03-g01-01",
            "name": "ndarray"
          },
          {
            "id": "C03-g01-02",
            "name": "数组形状"
          },
          {
            "id": "C03-g01-03",
            "name": "数组轴"
          },
          {
            "id": "C03-g01-04",
            "name": "数组数据类型"
          },
          {
            "id": "C03-g01-05",
            "name": "数组元素数量"
          },
          {
            "id": "C03-g01-06",
            "name": "数组创建"
          }
        ]
      },
      {
        "id": "C03-chapter-02",
        "name": "索引与形状变换",
        "topics": [
          {
            "id": "C03-g01-07",
            "name": "数组索引"
          },
          {
            "id": "C03-g01-08",
            "name": "数组切片"
          },
          {
            "id": "C03-g01-09",
            "name": "布尔筛选"
          },
          {
            "id": "C03-g01-10",
            "name": "reshape"
          },
          {
            "id": "C03-g01-11",
            "name": "transpose"
          }
        ]
      },
      {
        "id": "C03-chapter-03",
        "name": "广播、归约与向量化",
        "topics": [
          {
            "id": "C03-g01-12",
            "name": "数组广播"
          },
          {
            "id": "C03-g01-13",
            "name": "按轴求和"
          },
          {
            "id": "C03-g01-14",
            "name": "按轴求均值"
          },
          {
            "id": "C03-g01-15",
            "name": "向量化"
          }
        ]
      },
      {
        "id": "C03-chapter-04",
        "name": "表格与字段",
        "topics": [
          {
            "id": "C03-g01-16",
            "name": "表格字段"
          },
          {
            "id": "C03-g01-17",
            "name": "样本"
          },
          {
            "id": "C03-g01-18",
            "name": "特征"
          },
          {
            "id": "C03-g01-19",
            "name": "标签"
          },
          {
            "id": "C03-g01-20",
            "name": "DataFrame"
          }
        ]
      },
      {
        "id": "C03-chapter-05",
        "name": "表格读取与操作",
        "topics": [
          {
            "id": "C03-g01-21",
            "name": "读取表格"
          },
          {
            "id": "C03-g01-22",
            "name": "选择列"
          },
          {
            "id": "C03-g01-23",
            "name": "筛选行"
          },
          {
            "id": "C03-g01-24",
            "name": "分组统计"
          },
          {
            "id": "C03-g01-25",
            "name": "表格合并"
          }
        ]
      },
      {
        "id": "C03-chapter-06",
        "name": "清洗与特征处理",
        "topics": [
          {
            "id": "C03-g01-26",
            "name": "缺失值"
          },
          {
            "id": "C03-g01-27",
            "name": "重复值"
          },
          {
            "id": "C03-g01-28",
            "name": "异常值"
          },
          {
            "id": "C03-g01-29",
            "name": "类别编码"
          },
          {
            "id": "C03-g01-30",
            "name": "标准化"
          },
          {
            "id": "C03-g01-31",
            "name": "归一化"
          },
          {
            "id": "C03-g01-32",
            "name": "训练集拟合预处理"
          }
        ]
      },
      {
        "id": "C03-chapter-07",
        "name": "划分、质量与泄漏",
        "topics": [
          {
            "id": "C03-g01-33",
            "name": "分层划分"
          },
          {
            "id": "C03-g01-34",
            "name": "主体分组划分"
          },
          {
            "id": "C03-g01-35",
            "name": "时间划分"
          },
          {
            "id": "C03-g01-36",
            "name": "数据质量"
          },
          {
            "id": "C03-g01-37",
            "name": "标签质量"
          },
          {
            "id": "C03-g01-38",
            "name": "采样偏差"
          },
          {
            "id": "C03-g01-39",
            "name": "数据泄漏"
          }
        ]
      },
      {
        "id": "C03-chapter-08",
        "name": "统计图表",
        "topics": [
          {
            "id": "C03-g01-40",
            "name": "直方图"
          },
          {
            "id": "C03-g01-41",
            "name": "散点图"
          },
          {
            "id": "C03-g01-42",
            "name": "折线图"
          },
          {
            "id": "C03-g01-43",
            "name": "箱线图"
          },
          {
            "id": "C03-g01-44",
            "name": "坐标轴与图例"
          }
        ]
      }
    ]
  },
  {
    "id": "C04",
    "name": "PyTorch 与 Tensor 基础",
    "stage": "common",
    "groups": [
      {
        "id": "C04-chapter-01",
        "name": "Tensor 表示与属性",
        "topics": [
          {
            "id": "C04-g01-01",
            "name": "Tensor 与 ndarray"
          },
          {
            "id": "C04-g01-02",
            "name": "标量 Tensor"
          },
          {
            "id": "C04-g01-03",
            "name": "向量 Tensor"
          },
          {
            "id": "C04-g01-04",
            "name": "矩阵 Tensor"
          },
          {
            "id": "C04-g01-05",
            "name": "张量轴"
          },
          {
            "id": "C04-g01-06",
            "name": "张量维数"
          },
          {
            "id": "C04-g01-07",
            "name": "每轴长度"
          },
          {
            "id": "C04-g01-08",
            "name": "shape"
          },
          {
            "id": "C04-g01-09",
            "name": "numel"
          },
          {
            "id": "C04-g01-10",
            "name": "dtype"
          },
          {
            "id": "C04-g01-11",
            "name": "张量类型转换"
          }
        ]
      },
      {
        "id": "C04-chapter-02",
        "name": "设备与张量创建",
        "topics": [
          {
            "id": "C04-g01-12",
            "name": "数值精度"
          },
          {
            "id": "C04-g01-13",
            "name": "device"
          },
          {
            "id": "C04-g01-14",
            "name": "张量跨设备移动"
          },
          {
            "id": "C04-g01-15",
            "name": "torch.tensor"
          },
          {
            "id": "C04-g01-16",
            "name": "torch.zeros"
          },
          {
            "id": "C04-g01-17",
            "name": "torch.ones"
          },
          {
            "id": "C04-g01-18",
            "name": "torch.full"
          },
          {
            "id": "C04-g01-19",
            "name": "torch.arange"
          },
          {
            "id": "C04-g01-20",
            "name": "torch.linspace"
          },
          {
            "id": "C04-g01-21",
            "name": "随机张量创建"
          },
          {
            "id": "C04-g01-22",
            "name": "like 系列创建"
          },
          {
            "id": "C04-g01-23",
            "name": "默认数据类型"
          },
          {
            "id": "C04-g01-24",
            "name": "显式数据类型"
          },
          {
            "id": "C04-g01-25",
            "name": "张量随机种子"
          }
        ]
      },
      {
        "id": "C04-chapter-03",
        "name": "索引与切片",
        "topics": [
          {
            "id": "C04-g01-26",
            "name": "基本索引"
          },
          {
            "id": "C04-g01-27",
            "name": "张量切片"
          },
          {
            "id": "C04-g01-28",
            "name": "布尔索引"
          },
          {
            "id": "C04-g01-29",
            "name": "高级索引配对规则"
          }
        ]
      },
      {
        "id": "C04-chapter-04",
        "name": "形状、轴与拼接",
        "topics": [
          {
            "id": "C04-g01-30",
            "name": "reshape"
          },
          {
            "id": "C04-g01-31",
            "name": "view"
          },
          {
            "id": "C04-g01-32",
            "name": "transpose"
          },
          {
            "id": "C04-g01-33",
            "name": "permute"
          },
          {
            "id": "C04-g01-34",
            "name": "张量连续性"
          },
          {
            "id": "C04-g01-35",
            "name": "unsqueeze"
          },
          {
            "id": "C04-g01-36",
            "name": "squeeze"
          },
          {
            "id": "C04-g01-37",
            "name": "stack"
          },
          {
            "id": "C04-g01-38",
            "name": "cat"
          }
        ]
      },
      {
        "id": "C04-chapter-05",
        "name": "运算、广播与线性变换",
        "topics": [
          {
            "id": "C04-g01-39",
            "name": "逐元素运算"
          },
          {
            "id": "C04-g01-40",
            "name": "广播规则"
          },
          {
            "id": "C04-g01-41",
            "name": "按轴归约"
          },
          {
            "id": "C04-g01-42",
            "name": "keepdim"
          },
          {
            "id": "C04-g01-43",
            "name": "矩阵乘法"
          },
          {
            "id": "C04-g01-44",
            "name": "批量矩阵乘法"
          },
          {
            "id": "C04-g01-45",
            "name": "线性层维度约定"
          }
        ]
      },
      {
        "id": "C04-chapter-06",
        "name": "存储、复制与原地操作",
        "topics": [
          {
            "id": "C04-g01-46",
            "name": "张量复制"
          },
          {
            "id": "C04-g01-47",
            "name": "共享存储"
          },
          {
            "id": "C04-g01-48",
            "name": "原地操作"
          },
          {
            "id": "C04-g01-49",
            "name": "detach"
          }
        ]
      },
      {
        "id": "C04-chapter-07",
        "name": "计算图与自动微分",
        "topics": [
          {
            "id": "C04-g01-50",
            "name": "计算图"
          },
          {
            "id": "C04-g01-51",
            "name": "requires_grad"
          },
          {
            "id": "C04-g01-52",
            "name": "叶子张量"
          },
          {
            "id": "C04-g01-53",
            "name": "backward"
          },
          {
            "id": "C04-g01-54",
            "name": "梯度累积"
          },
          {
            "id": "C04-g01-55",
            "name": "no_grad"
          }
        ]
      },
      {
        "id": "C04-chapter-08",
        "name": "梯度管理与参数更新",
        "topics": [
          {
            "id": "C04-g01-56",
            "name": "清空梯度"
          },
          {
            "id": "C04-g01-57",
            "name": "手动参数更新"
          }
        ]
      }
    ]
  },
  {
    "id": "C05",
    "name": "机器学习基础与实验",
    "stage": "common",
    "groups": [
      {
        "id": "C05-chapter-01",
        "name": "任务、数据与模型",
        "topics": [
          {
            "id": "C05-g01-01",
            "name": "机器学习任务"
          },
          {
            "id": "C05-g01-02",
            "name": "样本与标签"
          },
          {
            "id": "C05-g01-03",
            "name": "模型"
          },
          {
            "id": "C05-g01-04",
            "name": "模型参数"
          },
          {
            "id": "C05-g01-05",
            "name": "预测"
          },
          {
            "id": "C05-g01-06",
            "name": "回归"
          },
          {
            "id": "C05-g01-07",
            "name": "分类"
          },
          {
            "id": "C05-g01-08",
            "name": "聚类"
          },
          {
            "id": "C05-g01-09",
            "name": "监督学习"
          },
          {
            "id": "C05-g01-10",
            "name": "无监督学习"
          }
        ]
      },
      {
        "id": "C05-chapter-02",
        "name": "学习范式与数据划分",
        "topics": [
          {
            "id": "C05-g01-11",
            "name": "自监督学习"
          },
          {
            "id": "C05-g01-12",
            "name": "训练集"
          },
          {
            "id": "C05-g01-13",
            "name": "验证集"
          },
          {
            "id": "C05-g01-14",
            "name": "测试集"
          }
        ]
      },
      {
        "id": "C05-chapter-03",
        "name": "线性回归与误差",
        "topics": [
          {
            "id": "C05-g01-15",
            "name": "线性回归"
          },
          {
            "id": "C05-g01-16",
            "name": "预测误差"
          },
          {
            "id": "C05-g01-17",
            "name": "均方误差"
          }
        ]
      },
      {
        "id": "C05-chapter-04",
        "name": "逻辑回归与分类输出",
        "topics": [
          {
            "id": "C05-g01-18",
            "name": "逻辑回归"
          },
          {
            "id": "C05-g01-19",
            "name": "概率输出"
          },
          {
            "id": "C05-g01-20",
            "name": "分类阈值"
          },
          {
            "id": "C05-g01-21",
            "name": "分类交叉熵"
          }
        ]
      },
      {
        "id": "C05-chapter-05",
        "name": "拟合、泛化与正则化",
        "topics": [
          {
            "id": "C05-g01-22",
            "name": "拟合"
          },
          {
            "id": "C05-g01-23",
            "name": "欠拟合"
          },
          {
            "id": "C05-g01-24",
            "name": "过拟合"
          },
          {
            "id": "C05-g01-25",
            "name": "泛化"
          },
          {
            "id": "C05-g01-26",
            "name": "正则化"
          },
          {
            "id": "C05-g01-27",
            "name": "L1 正则化"
          },
          {
            "id": "C05-g01-28",
            "name": "L2 正则化"
          },
          {
            "id": "C05-g01-29",
            "name": "偏差与方差"
          }
        ]
      },
      {
        "id": "C05-chapter-06",
        "name": "经典监督模型",
        "topics": [
          {
            "id": "C05-g01-30",
            "name": "kNN"
          },
          {
            "id": "C05-g01-31",
            "name": "决策树"
          },
          {
            "id": "C05-g01-32",
            "name": "随机森林"
          },
          {
            "id": "C05-g01-33",
            "name": "梯度提升"
          },
          {
            "id": "C05-g01-34",
            "name": "SVM"
          }
        ]
      },
      {
        "id": "C05-chapter-07",
        "name": "聚类与降维",
        "topics": [
          {
            "id": "C05-g01-35",
            "name": "k-means"
          },
          {
            "id": "C05-g01-36",
            "name": "PCA 实践"
          }
        ]
      },
      {
        "id": "C05-chapter-08",
        "name": "模型选择与基线",
        "topics": [
          {
            "id": "C05-g01-37",
            "name": "交叉验证"
          },
          {
            "id": "C05-g01-38",
            "name": "超参数"
          },
          {
            "id": "C05-g01-39",
            "name": "超参数搜索"
          },
          {
            "id": "C05-g01-40",
            "name": "简单基线"
          }
        ]
      },
      {
        "id": "C05-chapter-09",
        "name": "分类评测",
        "topics": [
          {
            "id": "C05-g01-41",
            "name": "混淆矩阵"
          },
          {
            "id": "C05-g01-42",
            "name": "准确率"
          },
          {
            "id": "C05-g01-43",
            "name": "Precision"
          },
          {
            "id": "C05-g01-44",
            "name": "Recall"
          },
          {
            "id": "C05-g01-45",
            "name": "F1"
          }
        ]
      },
      {
        "id": "C05-chapter-10",
        "name": "回归与不平衡评测",
        "topics": [
          {
            "id": "C05-g01-46",
            "name": "MAE"
          },
          {
            "id": "C05-g01-47",
            "name": "MSE"
          },
          {
            "id": "C05-g01-48",
            "name": "RMSE"
          },
          {
            "id": "C05-g01-49",
            "name": "类别不平衡"
          },
          {
            "id": "C05-g01-50",
            "name": "指标选择"
          }
        ]
      }
    ]
  },
  {
    "id": "C06",
    "name": "神经网络与训练原理",
    "stage": "common",
    "groups": [
      {
        "id": "C06-chapter-01",
        "name": "线性层与激活",
        "topics": [
          {
            "id": "C06-g01-01",
            "name": "线性层"
          },
          {
            "id": "C06-g01-02",
            "name": "权重"
          },
          {
            "id": "C06-g01-03",
            "name": "偏置"
          },
          {
            "id": "C06-g01-04",
            "name": "层的输入输出形状"
          },
          {
            "id": "C06-g01-05",
            "name": "激活函数"
          },
          {
            "id": "C06-g01-06",
            "name": "ReLU"
          },
          {
            "id": "C06-g01-07",
            "name": "Sigmoid"
          },
          {
            "id": "C06-g01-08",
            "name": "Softmax"
          }
        ]
      },
      {
        "id": "C06-chapter-02",
        "name": "网络结构与初始化",
        "topics": [
          {
            "id": "C06-g01-09",
            "name": "多层感知机（MLP，前馈神经网络）"
          },
          {
            "id": "C06-g01-10",
            "name": "前向传播"
          },
          {
            "id": "C06-g01-11",
            "name": "参数初始化"
          }
        ]
      },
      {
        "id": "C06-chapter-03",
        "name": "输出与损失",
        "topics": [
          {
            "id": "C06-g01-12",
            "name": "Logits"
          },
          {
            "id": "C06-g01-13",
            "name": "预测概率"
          },
          {
            "id": "C06-g01-14",
            "name": "分类损失"
          },
          {
            "id": "C06-g01-15",
            "name": "回归损失"
          }
        ]
      },
      {
        "id": "C06-chapter-04",
        "name": "自动微分与反向传播",
        "topics": [
          {
            "id": "C06-g01-16",
            "name": "自动微分"
          },
          {
            "id": "C06-g01-17",
            "name": "反向传播"
          }
        ]
      },
      {
        "id": "C06-chapter-05",
        "name": "训练批次与迭代",
        "topics": [
          {
            "id": "C06-g01-18",
            "name": "Batch"
          },
          {
            "id": "C06-g01-19",
            "name": "Mini-batch"
          },
          {
            "id": "C06-g01-20",
            "name": "Epoch"
          },
          {
            "id": "C06-g01-21",
            "name": "Step"
          }
        ]
      },
      {
        "id": "C06-chapter-06",
        "name": "优化器与更新状态",
        "topics": [
          {
            "id": "C06-g01-22",
            "name": "SGD"
          },
          {
            "id": "C06-g01-23",
            "name": "Momentum"
          },
          {
            "id": "C06-g01-24",
            "name": "Adam"
          },
          {
            "id": "C06-g01-25",
            "name": "AdamW"
          },
          {
            "id": "C06-g01-26",
            "name": "优化器状态"
          }
        ]
      },
      {
        "id": "C06-chapter-07",
        "name": "学习率与参数约束",
        "topics": [
          {
            "id": "C06-g01-27",
            "name": "学习率设置"
          },
          {
            "id": "C06-g01-28",
            "name": "Weight decay"
          },
          {
            "id": "C06-g01-29",
            "name": "梯度裁剪"
          }
        ]
      },
      {
        "id": "C06-chapter-08",
        "name": "正则化、归一化与模式",
        "topics": [
          {
            "id": "C06-g01-30",
            "name": "Dropout"
          },
          {
            "id": "C06-g01-31",
            "name": "网络归一化"
          },
          {
            "id": "C06-g01-32",
            "name": "训练模式"
          },
          {
            "id": "C06-g01-33",
            "name": "评测模式"
          },
          {
            "id": "C06-g01-34",
            "name": "model.train"
          },
          {
            "id": "C06-g01-35",
            "name": "model.eval"
          },
          {
            "id": "C06-g01-36",
            "name": "torch.no_grad"
          }
        ]
      },
      {
        "id": "C06-chapter-09",
        "name": "调度与训练停止",
        "topics": [
          {
            "id": "C06-g01-37",
            "name": "学习率调度"
          },
          {
            "id": "C06-g01-38",
            "name": "Warmup"
          },
          {
            "id": "C06-g01-39",
            "name": "早停"
          }
        ]
      }
    ]
  },
  {
    "id": "C07",
    "name": "训练工程与可复现性",
    "stage": "common",
    "groups": [
      {
        "id": "C07-chapter-01",
        "name": "数据加载与批次",
        "topics": [
          {
            "id": "C07-g01-01",
            "name": "Dataset"
          },
          {
            "id": "C07-g01-02",
            "name": "DataLoader"
          },
          {
            "id": "C07-g01-03",
            "name": "Shuffle"
          },
          {
            "id": "C07-g01-04",
            "name": "Collate"
          },
          {
            "id": "C07-g01-05",
            "name": "最后一个 Batch"
          }
        ]
      },
      {
        "id": "C07-chapter-02",
        "name": "训练组件与循环",
        "topics": [
          {
            "id": "C07-g01-06",
            "name": "模型职责"
          },
          {
            "id": "C07-g01-07",
            "name": "损失职责"
          },
          {
            "id": "C07-g01-08",
            "name": "优化器职责"
          },
          {
            "id": "C07-g01-09",
            "name": "训练循环"
          },
          {
            "id": "C07-g01-10",
            "name": "配置文件"
          }
        ]
      },
      {
        "id": "C07-chapter-03",
        "name": "配置、日志与实验标识",
        "topics": [
          {
            "id": "C07-g01-11",
            "name": "项目相对路径"
          },
          {
            "id": "C07-g01-12",
            "name": "训练日志"
          },
          {
            "id": "C07-g01-13",
            "name": "实验编号"
          },
          {
            "id": "C07-g01-14",
            "name": "state_dict"
          }
        ]
      },
      {
        "id": "C07-chapter-04",
        "name": "保存、恢复与推理",
        "topics": [
          {
            "id": "C07-g01-15",
            "name": "模型保存"
          },
          {
            "id": "C07-g01-16",
            "name": "优化器状态保存"
          },
          {
            "id": "C07-g01-17",
            "name": "恢复训练"
          },
          {
            "id": "C07-g01-18",
            "name": "最佳 Checkpoint"
          },
          {
            "id": "C07-g01-19",
            "name": "最后 Checkpoint"
          },
          {
            "id": "C07-g01-20",
            "name": "独立推理脚本"
          },
          {
            "id": "C07-g01-21",
            "name": "训练随机种子"
          }
        ]
      },
      {
        "id": "C07-chapter-05",
        "name": "版本与可复现性",
        "topics": [
          {
            "id": "C07-g01-22",
            "name": "数据版本"
          },
          {
            "id": "C07-g01-23",
            "name": "环境版本"
          },
          {
            "id": "C07-g01-24",
            "name": "代码版本"
          },
          {
            "id": "C07-g01-25",
            "name": "TensorBoard"
          }
        ]
      },
      {
        "id": "C07-chapter-06",
        "name": "可视化、测试与异常",
        "topics": [
          {
            "id": "C07-g01-26",
            "name": "单元测试"
          },
          {
            "id": "C07-g01-27",
            "name": "集成测试"
          },
          {
            "id": "C07-g01-28",
            "name": "异常处理"
          },
          {
            "id": "C07-g01-29",
            "name": "训练耗时"
          }
        ]
      },
      {
        "id": "C07-chapter-07",
        "name": "耗时、显存与效率",
        "topics": [
          {
            "id": "C07-g01-30",
            "name": "显存占用"
          },
          {
            "id": "C07-g01-31",
            "name": "数据读取瓶颈"
          },
          {
            "id": "C07-g01-32",
            "name": "混合精度入门"
          },
          {
            "id": "C07-g01-33",
            "name": "梯度累积入门"
          }
        ]
      }
    ]
  },
  {
    "id": "C08",
    "name": "Debug 与可信评测",
    "stage": "common",
    "groups": [
      {
        "id": "C08-chapter-01",
        "name": "报错定位与最小复现",
        "topics": [
          {
            "id": "C08-g01-01",
            "name": "阅读 Traceback"
          },
          {
            "id": "C08-g01-02",
            "name": "定位出错模块"
          },
          {
            "id": "C08-g01-03",
            "name": "最小复现"
          }
        ]
      },
      {
        "id": "C08-chapter-02",
        "name": "张量与数值检查",
        "topics": [
          {
            "id": "C08-g01-04",
            "name": "Shape 检查"
          },
          {
            "id": "C08-g01-05",
            "name": "Dtype 检查"
          },
          {
            "id": "C08-g01-06",
            "name": "Device 检查"
          },
          {
            "id": "C08-g01-07",
            "name": "取值范围检查"
          },
          {
            "id": "C08-g01-08",
            "name": "NaN 检查"
          },
          {
            "id": "C08-g01-09",
            "name": "Inf 检查"
          }
        ]
      },
      {
        "id": "C08-chapter-03",
        "name": "数据、损失与预处理",
        "topics": [
          {
            "id": "C08-g01-10",
            "name": "标签检查"
          },
          {
            "id": "C08-g01-11",
            "name": "数据顺序检查"
          },
          {
            "id": "C08-g01-12",
            "name": "损失输入检查"
          },
          {
            "id": "C08-g01-13",
            "name": "训练与推理预处理一致性"
          }
        ]
      },
      {
        "id": "C08-chapter-04",
        "name": "梯度与参数更新检查",
        "topics": [
          {
            "id": "C08-g01-14",
            "name": "梯度存在性检查"
          },
          {
            "id": "C08-g01-15",
            "name": "梯度大小检查"
          },
          {
            "id": "C08-g01-16",
            "name": "参数更新检查"
          }
        ]
      },
      {
        "id": "C08-chapter-05",
        "name": "最小训练验证",
        "topics": [
          {
            "id": "C08-g01-17",
            "name": "单 Batch 过拟合"
          },
          {
            "id": "C08-g01-18",
            "name": "极小数据集过拟合"
          }
        ]
      },
      {
        "id": "C08-chapter-06",
        "name": "曲线与样例分析",
        "topics": [
          {
            "id": "C08-g01-19",
            "name": "损失曲线"
          },
          {
            "id": "C08-g01-20",
            "name": "训练与验证差距"
          },
          {
            "id": "C08-g01-21",
            "name": "学习率曲线"
          },
          {
            "id": "C08-g01-22",
            "name": "成功样例"
          },
          {
            "id": "C08-g01-23",
            "name": "失败样例"
          },
          {
            "id": "C08-g01-24",
            "name": "错误分类"
          }
        ]
      },
      {
        "id": "C08-chapter-07",
        "name": "基线、对照与消融",
        "topics": [
          {
            "id": "C08-g01-25",
            "name": "公平基线"
          },
          {
            "id": "C08-g01-26",
            "name": "单变量对照"
          },
          {
            "id": "C08-g01-27",
            "name": "消融实验"
          },
          {
            "id": "C08-g01-28",
            "name": "敏感性分析"
          }
        ]
      },
      {
        "id": "C08-chapter-08",
        "name": "重复实验与统计",
        "topics": [
          {
            "id": "C08-g01-29",
            "name": "多随机种子实验"
          },
          {
            "id": "C08-g01-30",
            "name": "结果均值与标准差"
          },
          {
            "id": "C08-g01-31",
            "name": "实验置信区间"
          }
        ]
      },
      {
        "id": "C08-chapter-09",
        "name": "测试纪律与可靠性",
        "topics": [
          {
            "id": "C08-g01-32",
            "name": "测试集使用纪律"
          },
          {
            "id": "C08-g01-33",
            "name": "数据污染"
          },
          {
            "id": "C08-g01-34",
            "name": "泛化检验"
          },
          {
            "id": "C08-g01-35",
            "name": "鲁棒性入门"
          },
          {
            "id": "C08-g01-36",
            "name": "分布变化"
          },
          {
            "id": "C08-g01-37",
            "name": "模型校准入门"
          }
        ]
      },
      {
        "id": "C08-chapter-10",
        "name": "结论与限制",
        "topics": [
          {
            "id": "C08-g01-38",
            "name": "实验结论"
          },
          {
            "id": "C08-g01-39",
            "name": "实验限制"
          },
          {
            "id": "C08-g01-40",
            "name": "未验证假设"
          }
        ]
      }
    ]
  },
  {
    "id": "C09",
    "name": "论文阅读与小型复现",
    "stage": "common",
    "groups": [
      {
        "id": "C09-chapter-01",
        "name": "论文结构与阅读顺序",
        "topics": [
          {
            "id": "C09-g01-01",
            "name": "论文题目"
          },
          {
            "id": "C09-g01-02",
            "name": "摘要"
          },
          {
            "id": "C09-g01-03",
            "name": "引言"
          },
          {
            "id": "C09-g01-04",
            "name": "相关工作"
          },
          {
            "id": "C09-g01-05",
            "name": "方法部分"
          },
          {
            "id": "C09-g01-06",
            "name": "实验部分"
          },
          {
            "id": "C09-g01-07",
            "name": "局限部分"
          },
          {
            "id": "C09-g01-08",
            "name": "论文附录"
          }
        ]
      },
      {
        "id": "C09-chapter-02",
        "name": "任务、假设与实验协议",
        "topics": [
          {
            "id": "C09-g01-09",
            "name": "提取研究任务"
          },
          {
            "id": "C09-g01-10",
            "name": "论文输入输出"
          },
          {
            "id": "C09-g01-11",
            "name": "关键假设"
          },
          {
            "id": "C09-g01-12",
            "name": "模型结构"
          },
          {
            "id": "C09-g01-13",
            "name": "实验协议"
          }
        ]
      },
      {
        "id": "C09-chapter-03",
        "name": "公式、伪代码与结构图",
        "topics": [
          {
            "id": "C09-g01-14",
            "name": "公式符号"
          },
          {
            "id": "C09-g01-15",
            "name": "伪代码"
          },
          {
            "id": "C09-g01-16",
            "name": "结构图与代码对应"
          }
        ]
      },
      {
        "id": "C09-chapter-04",
        "name": "复现条件与实现",
        "topics": [
          {
            "id": "C09-g01-17",
            "name": "复现数据版本"
          },
          {
            "id": "C09-g01-18",
            "name": "复现数据划分"
          },
          {
            "id": "C09-g01-19",
            "name": "复现预处理"
          },
          {
            "id": "C09-g01-20",
            "name": "复现超参数"
          },
          {
            "id": "C09-g01-21",
            "name": "复现指标"
          },
          {
            "id": "C09-g01-22",
            "name": "复现 Checkpoint"
          },
          {
            "id": "C09-g01-23",
            "name": "官方实现"
          },
          {
            "id": "C09-g01-24",
            "name": "独立实现"
          },
          {
            "id": "C09-g01-25",
            "name": "结果差异排查"
          }
        ]
      },
      {
        "id": "C09-chapter-05",
        "name": "研究问题与论证",
        "topics": [
          {
            "id": "C09-g01-26",
            "name": "研究问题"
          },
          {
            "id": "C09-g01-27",
            "name": "研究动机"
          },
          {
            "id": "C09-g01-28",
            "name": "研究贡献"
          },
          {
            "id": "C09-g01-29",
            "name": "已有工作"
          },
          {
            "id": "C09-g01-30",
            "name": "证据与结论"
          }
        ]
      },
      {
        "id": "C09-chapter-06",
        "name": "引用、图表与报告",
        "topics": [
          {
            "id": "C09-g01-31",
            "name": "引用"
          },
          {
            "id": "C09-g01-32",
            "name": "参考文献"
          },
          {
            "id": "C09-g01-33",
            "name": "图表说明"
          },
          {
            "id": "C09-g01-34",
            "name": "实验报告"
          }
        ]
      }
    ]
  },
  {
    "id": "E01",
    "name": "自然语言处理与语言理解",
    "stage": "extension",
    "groups": [
      {
        "id": "E01-g01",
        "name": "从文字到模型输入",
        "topics": [
          {
            "id": "E01-01",
            "name": "字符与编码",
            "kind": "core"
          },
          {
            "id": "E01-02",
            "name": "文本清洗",
            "kind": "core"
          },
          {
            "id": "E01-03",
            "name": "分词与 token",
            "kind": "core"
          },
          {
            "id": "E01-04",
            "name": "词表与索引",
            "kind": "core"
          },
          {
            "id": "E01-05",
            "name": "未登录词",
            "kind": "core"
          },
          {
            "id": "E01-06",
            "name": "子词切分",
            "kind": "core"
          },
          {
            "id": "E01-07",
            "name": "padding 与截断",
            "kind": "core"
          },
          {
            "id": "E01-08",
            "name": "有效位置 mask",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E01-g02",
        "name": "表示与第一个文本模型",
        "topics": [
          {
            "id": "E01-09",
            "name": "one-hot 表示",
            "kind": "core"
          },
          {
            "id": "E01-10",
            "name": "词嵌入",
            "kind": "core"
          },
          {
            "id": "E01-11",
            "name": "文本池化",
            "kind": "core"
          },
          {
            "id": "E01-12",
            "name": "文本分类",
            "kind": "core"
          },
          {
            "id": "E01-13",
            "name": "TF-IDF 基线",
            "kind": "core"
          },
          {
            "id": "E01-14",
            "name": "词序与上下文",
            "kind": "core"
          },
          {
            "id": "E01-15",
            "name": "循环神经网络（RNN）与循环状态",
            "kind": "optional"
          },
          {
            "id": "E01-16",
            "name": "长短期记忆网络（LSTM）与门控",
            "kind": "optional"
          }
        ]
      },
      {
        "id": "E01-split-1",
        "name": "单头注意力与可见性",
        "topics": [
          {
            "id": "E01-17",
            "name": "Query、Key、Value",
            "kind": "core"
          },
          {
            "id": "E01-18",
            "name": "注意力分数",
            "kind": "core"
          },
          {
            "id": "E01-19",
            "name": "缩放与归一化",
            "kind": "core"
          },
          {
            "id": "E01-20",
            "name": "加权汇总",
            "kind": "core"
          },
          {
            "id": "E01-21",
            "name": "注意力 mask",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E01-split-2",
        "name": "多头、位置与 Transformer 子层",
        "topics": [
          {
            "id": "E01-22",
            "name": "多头注意力",
            "kind": "core"
          },
          {
            "id": "E01-23",
            "name": "位置编码",
            "kind": "core"
          },
          {
            "id": "E01-24",
            "name": "残差连接",
            "kind": "core"
          },
          {
            "id": "E01-25",
            "name": "LayerNorm",
            "kind": "core"
          },
          {
            "id": "E01-26",
            "name": "前馈子层（FFN）",
            "kind": "core"
          },
          {
            "id": "E01-27",
            "name": "Encoder 与 Decoder",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E01-g04",
        "name": "训练目标与任务适配",
        "topics": [
          {
            "id": "E01-28",
            "name": "掩码语言建模",
            "kind": "core"
          },
          {
            "id": "E01-29",
            "name": "自回归建模",
            "kind": "core"
          },
          {
            "id": "E01-30",
            "name": "预训练与微调",
            "kind": "core"
          },
          {
            "id": "E01-31",
            "name": "Token 分类",
            "kind": "core"
          },
          {
            "id": "E01-32",
            "name": "BIO 标注",
            "kind": "core"
          },
          {
            "id": "E01-33",
            "name": "语义匹配",
            "kind": "core"
          },
          {
            "id": "E01-34",
            "name": "抽取式阅读理解",
            "kind": "core"
          },
          {
            "id": "E01-35",
            "name": "监督指令微调（SFT）",
            "kind": "advanced"
          },
          {
            "id": "E01-36",
            "name": "偏好对齐",
            "kind": "advanced"
          },
          {
            "id": "E01-37",
            "name": "位置编码扩展",
            "kind": "optional"
          }
        ]
      },
      {
        "id": "E01-g05",
        "name": "项目评测与交付",
        "topics": [
          {
            "id": "E01-38",
            "name": "文本去重与泄漏",
            "kind": "core"
          },
          {
            "id": "E01-39",
            "name": "分类与实体评测",
            "kind": "core"
          },
          {
            "id": "E01-40",
            "name": "匹配与问答评测",
            "kind": "core"
          },
          {
            "id": "E01-41",
            "name": "跨域与表达变体",
            "kind": "core"
          },
          {
            "id": "E01-42",
            "name": "推理接口",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E01-post-training",
        "name": "大模型后训练总览",
        "topics": [
          {
            "id": "E01-POST-01",
            "name": "后训练：SFT、偏好优化与 RLHF",
            "kind": "advanced"
          }
        ]
      }
    ]
  },
  {
    "id": "E02",
    "name": "计算机视觉",
    "stage": "extension",
    "groups": [
      {
        "id": "E02-g01",
        "name": "图像与卷积",
        "topics": [
          {
            "id": "E02-01",
            "name": "像素与通道",
            "kind": "core"
          },
          {
            "id": "E02-02",
            "name": "图像读取与缩放",
            "kind": "core"
          },
          {
            "id": "E02-03",
            "name": "图像标签",
            "kind": "core"
          },
          {
            "id": "E02-04",
            "name": "卷积核",
            "kind": "core"
          },
          {
            "id": "E02-05",
            "name": "多通道卷积",
            "kind": "core"
          },
          {
            "id": "E02-06",
            "name": "stride 与 padding",
            "kind": "core"
          },
          {
            "id": "E02-07",
            "name": "感受野",
            "kind": "core"
          },
          {
            "id": "E02-08",
            "name": "池化",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E02-g02",
        "name": "图像分类与迁移学习",
        "topics": [
          {
            "id": "E02-09",
            "name": "CNN 分类器",
            "kind": "core"
          },
          {
            "id": "E02-10",
            "name": "残差块",
            "kind": "core"
          },
          {
            "id": "E02-11",
            "name": "数据增强",
            "kind": "core"
          },
          {
            "id": "E02-12",
            "name": "迁移学习",
            "kind": "core"
          },
          {
            "id": "E02-13",
            "name": "类别不平衡",
            "kind": "core"
          },
          {
            "id": "E02-14",
            "name": "分类错误分析",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E02-g03",
        "name": "定位与分割",
        "topics": [
          {
            "id": "E02-15",
            "name": "边界框坐标",
            "kind": "core"
          },
          {
            "id": "E02-16",
            "name": "IoU",
            "kind": "core"
          },
          {
            "id": "E02-17",
            "name": "检测匹配",
            "kind": "core"
          },
          {
            "id": "E02-18",
            "name": "检测头",
            "kind": "core"
          },
          {
            "id": "E02-19",
            "name": "NMS",
            "kind": "core"
          },
          {
            "id": "E02-20",
            "name": "AP",
            "kind": "core"
          },
          {
            "id": "E02-21",
            "name": "语义分割",
            "kind": "core"
          },
          {
            "id": "E02-22",
            "name": "上采样与跳连",
            "kind": "core"
          },
          {
            "id": "E02-23",
            "name": "Dice 与分割 IoU",
            "kind": "core"
          },
          {
            "id": "E02-24",
            "name": "实例分割",
            "kind": "advanced"
          }
        ]
      },
      {
        "id": "E02-g04",
        "name": "ViT 与场景验证",
        "topics": [
          {
            "id": "E02-25",
            "name": "图像 patch",
            "kind": "core"
          },
          {
            "id": "E02-26",
            "name": "Patch embedding",
            "kind": "core"
          },
          {
            "id": "E02-27",
            "name": "空间位置信息",
            "kind": "core"
          },
          {
            "id": "E02-28",
            "name": "视觉分类输出",
            "kind": "core"
          },
          {
            "id": "E02-29",
            "name": "场景变化",
            "kind": "core"
          },
          {
            "id": "E02-30",
            "name": "视觉推理流程",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E02-yolo",
        "name": "YOLO 目标检测实战",
        "topics": [
          {
            "id": "E02-YOLO-01",
            "name": "YOLO 检测流程与版本边界",
            "kind": "advanced"
          },
          {
            "id": "E02-YOLO-02",
            "name": "YOLO 数据标注与划分",
            "kind": "advanced"
          },
          {
            "id": "E02-YOLO-03",
            "name": "YOLO 小数据集微调",
            "kind": "advanced"
          },
          {
            "id": "E02-YOLO-04",
            "name": "YOLO 误检漏检与项目交付",
            "kind": "advanced"
          }
        ]
      }
    ]
  },
  {
    "id": "E03",
    "name": "表征学习与自监督学习",
    "stage": "extension",
    "groups": [
      {
        "id": "E03-g01",
        "name": "表征与检索基线",
        "topics": [
          {
            "id": "E03-01",
            "name": "表征向量",
            "kind": "core"
          },
          {
            "id": "E03-02",
            "name": "向量归一化",
            "kind": "core"
          },
          {
            "id": "E03-03",
            "name": "相似度排序",
            "kind": "core"
          },
          {
            "id": "E03-04",
            "name": "检索标注",
            "kind": "core"
          },
          {
            "id": "E03-05",
            "name": "Recall@K",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E03-g02",
        "name": "对比学习",
        "topics": [
          {
            "id": "E03-06",
            "name": "两个视图",
            "kind": "core"
          },
          {
            "id": "E03-07",
            "name": "正样本对",
            "kind": "core"
          },
          {
            "id": "E03-08",
            "name": "负样本",
            "kind": "core"
          },
          {
            "id": "E03-09",
            "name": "温度参数",
            "kind": "core"
          },
          {
            "id": "E03-10",
            "name": "对比损失",
            "kind": "core"
          },
          {
            "id": "E03-11",
            "name": "投影头",
            "kind": "core"
          },
          {
            "id": "E03-12",
            "name": "Batch 组织",
            "kind": "core"
          },
          {
            "id": "E03-13",
            "name": "表征坍塌",
            "kind": "core"
          },
          {
            "id": "E03-14",
            "name": "动量编码器",
            "kind": "advanced"
          }
        ]
      },
      {
        "id": "E03-g03",
        "name": "其他目标与表征验收",
        "topics": [
          {
            "id": "E03-15",
            "name": "掩码重建",
            "kind": "core"
          },
          {
            "id": "E03-16",
            "name": "重建与语义",
            "kind": "core"
          },
          {
            "id": "E03-17",
            "name": "线性探测",
            "kind": "core"
          },
          {
            "id": "E03-18",
            "name": "kNN 探测",
            "kind": "core"
          },
          {
            "id": "E03-19",
            "name": "少标注实验",
            "kind": "core"
          },
          {
            "id": "E03-20",
            "name": "迁移实验",
            "kind": "core"
          },
          {
            "id": "E03-21",
            "name": "索引保存",
            "kind": "core"
          },
          {
            "id": "E03-22",
            "name": "检索失败分析",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E04",
    "name": "生成模型与 Diffusion",
    "stage": "extension",
    "groups": [
      {
        "id": "E04-g01",
        "name": "噪声与前向加噪",
        "topics": [
          {
            "id": "E04-01",
            "name": "数据分布与生成",
            "kind": "core"
          },
          {
            "id": "E04-02",
            "name": "高斯噪声采样",
            "kind": "core"
          },
          {
            "id": "E04-03",
            "name": "噪声强度",
            "kind": "core"
          },
          {
            "id": "E04-04",
            "name": "时间步",
            "kind": "core"
          },
          {
            "id": "E04-05",
            "name": "单步加噪",
            "kind": "core"
          },
          {
            "id": "E04-06",
            "name": "噪声调度",
            "kind": "core"
          },
          {
            "id": "E04-07",
            "name": "累积信号系数",
            "kind": "core"
          },
          {
            "id": "E04-08",
            "name": "任意时间步加噪",
            "kind": "core"
          },
          {
            "id": "E04-09",
            "name": "信噪比",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E04-g02",
        "name": "去噪训练",
        "topics": [
          {
            "id": "E04-10",
            "name": "条件去噪问题",
            "kind": "core"
          },
          {
            "id": "E04-11",
            "name": "时间步编码",
            "kind": "core"
          },
          {
            "id": "E04-12",
            "name": "去噪网络",
            "kind": "core"
          },
          {
            "id": "E04-13",
            "name": "噪声预测目标",
            "kind": "core"
          },
          {
            "id": "E04-14",
            "name": "原样本预测目标",
            "kind": "core"
          },
          {
            "id": "E04-15",
            "name": "预测目标转换",
            "kind": "core"
          },
          {
            "id": "E04-16",
            "name": "时间步采样",
            "kind": "core"
          },
          {
            "id": "E04-17",
            "name": "去噪损失",
            "kind": "core"
          },
          {
            "id": "E04-18",
            "name": "训练检查",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E04-split-1",
        "name": "反向采样与生成轨迹",
        "topics": [
          {
            "id": "E04-19",
            "name": "训练与生成的区别",
            "kind": "core"
          },
          {
            "id": "E04-20",
            "name": "反向更新",
            "kind": "core"
          },
          {
            "id": "E04-21",
            "name": "采样随机性",
            "kind": "core"
          },
          {
            "id": "E04-22",
            "name": "DDPM 采样",
            "kind": "core"
          },
          {
            "id": "E04-23",
            "name": "DDIM 采样",
            "kind": "core"
          },
          {
            "id": "E04-24",
            "name": "采样步数",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E04-split-2",
        "name": "条件控制与潜空间生成",
        "topics": [
          {
            "id": "E04-25",
            "name": "类别条件",
            "kind": "core"
          },
          {
            "id": "E04-26",
            "name": "无条件训练分支",
            "kind": "core"
          },
          {
            "id": "E04-27",
            "name": "Classifier-free guidance",
            "kind": "core"
          },
          {
            "id": "E04-28",
            "name": "文本条件",
            "kind": "advanced"
          },
          {
            "id": "E04-29",
            "name": "图像条件",
            "kind": "advanced"
          },
          {
            "id": "E04-30",
            "name": "潜空间扩散",
            "kind": "advanced"
          }
        ]
      },
      {
        "id": "E04-g04",
        "name": "评测及生成模型补充分支",
        "topics": [
          {
            "id": "E04-31",
            "name": "质量与多样性",
            "kind": "core"
          },
          {
            "id": "E04-32",
            "name": "条件遵循",
            "kind": "core"
          },
          {
            "id": "E04-33",
            "name": "分布指标",
            "kind": "core"
          },
          {
            "id": "E04-34",
            "name": "记忆与近重复",
            "kind": "core"
          },
          {
            "id": "E04-35",
            "name": "固定随机种子对照",
            "kind": "core"
          },
          {
            "id": "E04-36",
            "name": "VAE 潜变量",
            "kind": "optional"
          },
          {
            "id": "E04-37",
            "name": "VAE 训练目标",
            "kind": "optional"
          },
          {
            "id": "E04-38",
            "name": "GAN 对抗目标",
            "kind": "optional"
          },
          {
            "id": "E04-39",
            "name": "GAN 模式坍塌",
            "kind": "optional"
          }
        ]
      }
    ]
  },
  {
    "id": "E05",
    "name": "多模态理解与检索",
    "stage": "extension",
    "groups": [
      {
        "id": "E05-g01",
        "name": "配对数据与表示",
        "topics": [
          {
            "id": "E05-01",
            "name": "模态",
            "kind": "core"
          },
          {
            "id": "E05-02",
            "name": "图文配对",
            "kind": "core"
          },
          {
            "id": "E05-03",
            "name": "配对质量",
            "kind": "core"
          },
          {
            "id": "E05-04",
            "name": "文本编码器",
            "kind": "core"
          },
          {
            "id": "E05-05",
            "name": "图像编码器",
            "kind": "core"
          },
          {
            "id": "E05-06",
            "name": "投影到共享空间",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E05-g02",
        "name": "对齐与检索",
        "topics": [
          {
            "id": "E05-07",
            "name": "Batch 相似度矩阵",
            "kind": "core"
          },
          {
            "id": "E05-08",
            "name": "双向对比目标",
            "kind": "core"
          },
          {
            "id": "E05-09",
            "name": "多正样本",
            "kind": "core"
          },
          {
            "id": "E05-10",
            "name": "跨模态检索",
            "kind": "core"
          },
          {
            "id": "E05-11",
            "name": "检索评测",
            "kind": "core"
          },
          {
            "id": "E05-12",
            "name": "零样本分类",
            "kind": "advanced"
          }
        ]
      },
      {
        "id": "E05-g03",
        "name": "融合与问答",
        "topics": [
          {
            "id": "E05-13",
            "name": "视觉 token",
            "kind": "core"
          },
          {
            "id": "E05-14",
            "name": "Cross-attention",
            "kind": "core"
          },
          {
            "id": "E05-15",
            "name": "早期与后期融合",
            "kind": "core"
          },
          {
            "id": "E05-16",
            "name": "图文问答样本",
            "kind": "core"
          },
          {
            "id": "E05-17",
            "name": "问答预测头",
            "kind": "core"
          },
          {
            "id": "E05-18",
            "name": "证据对应",
            "kind": "core"
          },
          {
            "id": "E05-19",
            "name": "模态消融",
            "kind": "core"
          },
          {
            "id": "E05-20",
            "name": "模态缺失",
            "kind": "core"
          },
          {
            "id": "E05-21",
            "name": "多模态偏差",
            "kind": "core"
          },
          {
            "id": "E05-22",
            "name": "多模态推理接口",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E06",
    "name": "图学习与推荐",
    "stage": "extension",
    "groups": [
      {
        "id": "E06-g01",
        "name": "图的表示",
        "topics": [
          {
            "id": "E06-01",
            "name": "节点与边",
            "kind": "core"
          },
          {
            "id": "E06-02",
            "name": "有向与无向",
            "kind": "core"
          },
          {
            "id": "E06-03",
            "name": "度与邻域",
            "kind": "core"
          },
          {
            "id": "E06-04",
            "name": "邻接矩阵",
            "kind": "core"
          },
          {
            "id": "E06-05",
            "name": "边列表与稀疏表示",
            "kind": "core"
          },
          {
            "id": "E06-06",
            "name": "节点与边特征",
            "kind": "core"
          },
          {
            "id": "E06-07",
            "name": "二部图",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E06-g02",
        "name": "消息传递",
        "topics": [
          {
            "id": "E06-08",
            "name": "邻居聚合",
            "kind": "core"
          },
          {
            "id": "E06-09",
            "name": "自环",
            "kind": "core"
          },
          {
            "id": "E06-10",
            "name": "度归一化",
            "kind": "core"
          },
          {
            "id": "E06-11",
            "name": "GCN 层",
            "kind": "core"
          },
          {
            "id": "E06-12",
            "name": "图注意力",
            "kind": "core"
          },
          {
            "id": "E06-13",
            "name": "多层传播",
            "kind": "core"
          },
          {
            "id": "E06-14",
            "name": "过平滑",
            "kind": "core"
          },
          {
            "id": "E06-15",
            "name": "邻居采样",
            "kind": "core"
          },
          {
            "id": "E06-16",
            "name": "图 batch",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E06-g03",
        "name": "推荐与可信评测",
        "topics": [
          {
            "id": "E06-17",
            "name": "节点分类",
            "kind": "core"
          },
          {
            "id": "E06-18",
            "name": "链接打分",
            "kind": "core"
          },
          {
            "id": "E06-19",
            "name": "负采样",
            "kind": "core"
          },
          {
            "id": "E06-20",
            "name": "时间划分",
            "kind": "core"
          },
          {
            "id": "E06-21",
            "name": "冷启动",
            "kind": "core"
          },
          {
            "id": "E06-22",
            "name": "排序指标",
            "kind": "core"
          },
          {
            "id": "E06-23",
            "name": "流行度基线",
            "kind": "core"
          },
          {
            "id": "E06-24",
            "name": "推荐依据",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E07",
    "name": "强化学习与序贯决策",
    "stage": "extension",
    "groups": [
      {
        "id": "E07-g01",
        "name": "环境与价值",
        "topics": [
          {
            "id": "E07-01",
            "name": "状态",
            "kind": "core"
          },
          {
            "id": "E07-02",
            "name": "动作",
            "kind": "core"
          },
          {
            "id": "E07-03",
            "name": "奖励",
            "kind": "core"
          },
          {
            "id": "E07-04",
            "name": "转移",
            "kind": "core"
          },
          {
            "id": "E07-05",
            "name": "回合与终止",
            "kind": "core"
          },
          {
            "id": "E07-06",
            "name": "马尔可夫性",
            "kind": "core"
          },
          {
            "id": "E07-07",
            "name": "回报与折扣",
            "kind": "core"
          },
          {
            "id": "E07-08",
            "name": "策略",
            "kind": "core"
          },
          {
            "id": "E07-09",
            "name": "状态价值与动作价值",
            "kind": "core"
          },
          {
            "id": "E07-10",
            "name": "Bellman 关系",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E07-g02",
        "name": "表格学习与 DQN",
        "topics": [
          {
            "id": "E07-11",
            "name": "探索与利用",
            "kind": "core"
          },
          {
            "id": "E07-12",
            "name": "Monte Carlo 更新",
            "kind": "core"
          },
          {
            "id": "E07-13",
            "name": "TD 更新",
            "kind": "core"
          },
          {
            "id": "E07-14",
            "name": "Q-Learning",
            "kind": "core"
          },
          {
            "id": "E07-15",
            "name": "SARSA",
            "kind": "core"
          },
          {
            "id": "E07-16",
            "name": "On-policy 与 Off-policy",
            "kind": "core"
          },
          {
            "id": "E07-17",
            "name": "DQN",
            "kind": "core"
          },
          {
            "id": "E07-18",
            "name": "经验回放",
            "kind": "core"
          },
          {
            "id": "E07-19",
            "name": "目标网络",
            "kind": "core"
          },
          {
            "id": "E07-20",
            "name": "终止 mask",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E07-g03",
        "name": "策略方法与验收",
        "topics": [
          {
            "id": "E07-21",
            "name": "策略梯度",
            "kind": "core"
          },
          {
            "id": "E07-22",
            "name": "基线与优势",
            "kind": "core"
          },
          {
            "id": "E07-23",
            "name": "Actor-Critic",
            "kind": "core"
          },
          {
            "id": "E07-24",
            "name": "PPO 更新约束",
            "kind": "core"
          },
          {
            "id": "E07-25",
            "name": "奖励设计检查",
            "kind": "core"
          },
          {
            "id": "E07-26",
            "name": "多种子评测",
            "kind": "core"
          },
          {
            "id": "E07-27",
            "name": "未见环境",
            "kind": "core"
          },
          {
            "id": "E07-28",
            "name": "约束违规与样本效率",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E08",
    "name": "RAG 与 AI Agent",
    "stage": "extension",
    "groups": [
      {
        "id": "E08-g01",
        "name": "文档到检索库",
        "topics": [
          {
            "id": "E08-01",
            "name": "文档解析",
            "kind": "core"
          },
          {
            "id": "E08-02",
            "name": "文档来源",
            "kind": "core"
          },
          {
            "id": "E08-03",
            "name": "文档分块",
            "kind": "core"
          },
          {
            "id": "E08-04",
            "name": "元数据过滤",
            "kind": "core"
          },
          {
            "id": "E08-05",
            "name": "关键词检索",
            "kind": "core"
          },
          {
            "id": "E08-06",
            "name": "向量检索",
            "kind": "core"
          },
          {
            "id": "E08-07",
            "name": "混合检索",
            "kind": "core"
          },
          {
            "id": "E08-08",
            "name": "重排",
            "kind": "core"
          },
          {
            "id": "E08-09",
            "name": "检索标注与召回",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E08-g02",
        "name": "有证据的回答",
        "topics": [
          {
            "id": "E08-10",
            "name": "上下文预算",
            "kind": "core"
          },
          {
            "id": "E08-11",
            "name": "提示结构",
            "kind": "core"
          },
          {
            "id": "E08-12",
            "name": "引用绑定",
            "kind": "core"
          },
          {
            "id": "E08-13",
            "name": "无证据回答",
            "kind": "core"
          },
          {
            "id": "E08-14",
            "name": "多轮检索",
            "kind": "core"
          },
          {
            "id": "E08-15",
            "name": "会话状态",
            "kind": "core"
          },
          {
            "id": "E08-16",
            "name": "回答评测",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E08-g03",
        "name": "工具与执行",
        "topics": [
          {
            "id": "E08-17",
            "name": "工具定义",
            "kind": "core"
          },
          {
            "id": "E08-18",
            "name": "参数校验",
            "kind": "core"
          },
          {
            "id": "E08-19",
            "name": "工具执行反馈",
            "kind": "core"
          },
          {
            "id": "E08-20",
            "name": "任务分解",
            "kind": "core"
          },
          {
            "id": "E08-21",
            "name": "工作流状态",
            "kind": "core"
          },
          {
            "id": "E08-22",
            "name": "重试与幂等",
            "kind": "core"
          },
          {
            "id": "E08-23",
            "name": "终止条件",
            "kind": "core"
          },
          {
            "id": "E08-24",
            "name": "执行权限",
            "kind": "core"
          },
          {
            "id": "E08-25",
            "name": "Prompt injection",
            "kind": "core"
          },
          {
            "id": "E08-26",
            "name": "记忆与索引",
            "kind": "core"
          },
          {
            "id": "E08-27",
            "name": "Agent 评测",
            "kind": "core"
          },
          {
            "id": "E08-28",
            "name": "多 Agent",
            "kind": "optional"
          }
        ]
      }
    ]
  },
  {
    "id": "E09",
    "name": "高效训练、模型压缩与部署",
    "stage": "extension",
    "groups": [
      {
        "id": "E09-g01",
        "name": "性能测量",
        "topics": [
          {
            "id": "E09-01",
            "name": "参数量与存储",
            "kind": "core"
          },
          {
            "id": "E09-02",
            "name": "运算量",
            "kind": "core"
          },
          {
            "id": "E09-03",
            "name": "延迟与吞吐",
            "kind": "core"
          },
          {
            "id": "E09-04",
            "name": "测量条件",
            "kind": "core"
          },
          {
            "id": "E09-05",
            "name": "显存组成",
            "kind": "core"
          },
          {
            "id": "E09-06",
            "name": "Profiler",
            "kind": "core"
          },
          {
            "id": "E09-07",
            "name": "数据加载瓶颈",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E09-g02",
        "name": "训练效率",
        "topics": [
          {
            "id": "E09-08",
            "name": "混合精度",
            "kind": "core"
          },
          {
            "id": "E09-09",
            "name": "梯度缩放",
            "kind": "core"
          },
          {
            "id": "E09-10",
            "name": "梯度累积",
            "kind": "core"
          },
          {
            "id": "E09-11",
            "name": "激活检查点",
            "kind": "core"
          },
          {
            "id": "E09-12",
            "name": "数据并行",
            "kind": "core"
          },
          {
            "id": "E09-13",
            "name": "AllReduce",
            "kind": "core"
          },
          {
            "id": "E09-14",
            "name": "分布式采样",
            "kind": "core"
          },
          {
            "id": "E09-15",
            "name": "状态分片",
            "kind": "advanced"
          },
          {
            "id": "E09-16",
            "name": "LoRA",
            "kind": "core"
          },
          {
            "id": "E09-17",
            "name": "Offload",
            "kind": "optional"
          }
        ]
      },
      {
        "id": "E09-g03",
        "name": "压缩与推理",
        "topics": [
          {
            "id": "E09-18",
            "name": "蒸馏温度",
            "kind": "core"
          },
          {
            "id": "E09-19",
            "name": "蒸馏损失",
            "kind": "core"
          },
          {
            "id": "E09-20",
            "name": "结构化剪枝",
            "kind": "core"
          },
          {
            "id": "E09-21",
            "name": "量化映射",
            "kind": "core"
          },
          {
            "id": "E09-22",
            "name": "PTQ 校准",
            "kind": "core"
          },
          {
            "id": "E09-23",
            "name": "QAT",
            "kind": "core"
          },
          {
            "id": "E09-24",
            "name": "低比特权重",
            "kind": "advanced"
          },
          {
            "id": "E09-25",
            "name": "KV cache",
            "kind": "core"
          },
          {
            "id": "E09-26",
            "name": "批处理服务",
            "kind": "core"
          },
          {
            "id": "E09-27",
            "name": "模型导出",
            "kind": "core"
          },
          {
            "id": "E09-28",
            "name": "服务接口",
            "kind": "core"
          },
          {
            "id": "E09-29",
            "name": "质量效率曲线",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E10",
    "name": "可信评测、鲁棒性与隐私安全",
    "stage": "extension",
    "groups": [
      {
        "id": "E10-g01",
        "name": "评测协议与统计",
        "topics": [
          {
            "id": "E10-01",
            "name": "评测对象",
            "kind": "core"
          },
          {
            "id": "E10-02",
            "name": "基线公平性",
            "kind": "core"
          },
          {
            "id": "E10-03",
            "name": "多种子结果",
            "kind": "core"
          },
          {
            "id": "E10-04",
            "name": "配对比较",
            "kind": "core"
          },
          {
            "id": "E10-05",
            "name": "Bootstrap 区间",
            "kind": "core"
          },
          {
            "id": "E10-06",
            "name": "多重比较",
            "kind": "core"
          },
          {
            "id": "E10-07",
            "name": "测试集污染",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E10-g02",
        "name": "分布变化与校准",
        "topics": [
          {
            "id": "E10-08",
            "name": "分布偏移",
            "kind": "core"
          },
          {
            "id": "E10-09",
            "name": "OOD 检测",
            "kind": "core"
          },
          {
            "id": "E10-10",
            "name": "扰动协议",
            "kind": "core"
          },
          {
            "id": "E10-11",
            "name": "鲁棒性曲线",
            "kind": "core"
          },
          {
            "id": "E10-12",
            "name": "置信度与正确率",
            "kind": "core"
          },
          {
            "id": "E10-13",
            "name": "可靠性图",
            "kind": "core"
          },
          {
            "id": "E10-14",
            "name": "ECE",
            "kind": "core"
          },
          {
            "id": "E10-15",
            "name": "温度校准",
            "kind": "core"
          },
          {
            "id": "E10-16",
            "name": "分组评测",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E10-g03",
        "name": "解释、攻击与防护",
        "topics": [
          {
            "id": "E10-17",
            "name": "特征归因",
            "kind": "core"
          },
          {
            "id": "E10-18",
            "name": "遮挡实验",
            "kind": "core"
          },
          {
            "id": "E10-19",
            "name": "威胁模型",
            "kind": "core"
          },
          {
            "id": "E10-20",
            "name": "对抗扰动",
            "kind": "core"
          },
          {
            "id": "E10-21",
            "name": "数据投毒与后门",
            "kind": "core"
          },
          {
            "id": "E10-22",
            "name": "成员推断",
            "kind": "core"
          },
          {
            "id": "E10-23",
            "name": "模型反演与抽取",
            "kind": "optional"
          },
          {
            "id": "E10-24",
            "name": "差分隐私直观基础",
            "kind": "core"
          },
          {
            "id": "E10-25",
            "name": "梯度裁剪与加噪",
            "kind": "advanced"
          },
          {
            "id": "E10-26",
            "name": "防护验证",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E11",
    "name": "医学 AI 与领域迁移",
    "stage": "extension",
    "groups": [
      {
        "id": "E11-g01",
        "name": "领域与数据协议",
        "topics": [
          {
            "id": "E11-01",
            "name": "任务定义",
            "kind": "core"
          },
          {
            "id": "E11-02",
            "name": "标签来源",
            "kind": "core"
          },
          {
            "id": "E11-03",
            "name": "患者与样本",
            "kind": "core"
          },
          {
            "id": "E11-04",
            "name": "患者级划分",
            "kind": "core"
          },
          {
            "id": "E11-05",
            "name": "图像与元数据",
            "kind": "core"
          },
          {
            "id": "E11-06",
            "name": "领域预处理",
            "kind": "core"
          },
          {
            "id": "E11-07",
            "name": "标注一致性",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E11-g02",
        "name": "建模与临床相关指标",
        "topics": [
          {
            "id": "E11-08",
            "name": "分类或分割基线",
            "kind": "core"
          },
          {
            "id": "E11-09",
            "name": "敏感度与特异度",
            "kind": "core"
          },
          {
            "id": "E11-10",
            "name": "ROC 与 PR",
            "kind": "core"
          },
          {
            "id": "E11-11",
            "name": "分割边界指标",
            "kind": "core"
          },
          {
            "id": "E11-12",
            "name": "患者级汇总",
            "kind": "core"
          },
          {
            "id": "E11-13",
            "name": "区间与重采样",
            "kind": "core"
          },
          {
            "id": "E11-14",
            "name": "阈值选择",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E11-g03",
        "name": "外部验证与选学分支",
        "topics": [
          {
            "id": "E11-15",
            "name": "中心与设备差异",
            "kind": "core"
          },
          {
            "id": "E11-16",
            "name": "外部队列",
            "kind": "core"
          },
          {
            "id": "E11-17",
            "name": "域适应与域泛化",
            "kind": "core"
          },
          {
            "id": "E11-18",
            "name": "特征对齐",
            "kind": "core"
          },
          {
            "id": "E11-19",
            "name": "MMD",
            "kind": "core"
          },
          {
            "id": "E11-20",
            "name": "对抗域对齐",
            "kind": "advanced"
          },
          {
            "id": "E11-21",
            "name": "WSI 切块",
            "kind": "optional"
          },
          {
            "id": "E11-22",
            "name": "染色归一化",
            "kind": "optional"
          },
          {
            "id": "E11-23",
            "name": "图像配准",
            "kind": "optional"
          },
          {
            "id": "E11-24",
            "name": "分组与失败分析",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E12",
    "name": "联邦学习与协作训练",
    "stage": "extension",
    "groups": [
      {
        "id": "E12-g01",
        "name": "协作结构与数据",
        "topics": [
          {
            "id": "E12-01",
            "name": "客户端与服务器",
            "kind": "core"
          },
          {
            "id": "E12-02",
            "name": "集中式与联邦",
            "kind": "core"
          },
          {
            "id": "E12-03",
            "name": "IID 与非 IID",
            "kind": "core"
          },
          {
            "id": "E12-04",
            "name": "客户端数据划分",
            "kind": "core"
          },
          {
            "id": "E12-05",
            "name": "独立训练基线",
            "kind": "core"
          },
          {
            "id": "E12-06",
            "name": "集中式基线",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E12-g02",
        "name": "FedAvg 与异质性",
        "topics": [
          {
            "id": "E12-07",
            "name": "初始化与下发",
            "kind": "core"
          },
          {
            "id": "E12-08",
            "name": "本地更新",
            "kind": "core"
          },
          {
            "id": "E12-09",
            "name": "参数聚合",
            "kind": "core"
          },
          {
            "id": "E12-10",
            "name": "客户端采样",
            "kind": "core"
          },
          {
            "id": "E12-11",
            "name": "通信轮数",
            "kind": "core"
          },
          {
            "id": "E12-12",
            "name": "客户端漂移",
            "kind": "core"
          },
          {
            "id": "E12-13",
            "name": "个性化模型",
            "kind": "core"
          },
          {
            "id": "E12-14",
            "name": "掉线与慢客户端",
            "kind": "core"
          },
          {
            "id": "E12-15",
            "name": "通信成本",
            "kind": "core"
          }
        ]
      },
      {
        "id": "E12-g03",
        "name": "隐私与联合验收",
        "topics": [
          {
            "id": "E12-16",
            "name": "更新泄漏",
            "kind": "core"
          },
          {
            "id": "E12-17",
            "name": "安全聚合",
            "kind": "advanced"
          },
          {
            "id": "E12-18",
            "name": "隐私噪声",
            "kind": "advanced"
          },
          {
            "id": "E12-19",
            "name": "客户端指标",
            "kind": "core"
          },
          {
            "id": "E12-20",
            "name": "聚合与公平性",
            "kind": "core"
          },
          {
            "id": "E12-21",
            "name": "异质性实验",
            "kind": "core"
          },
          {
            "id": "E12-22",
            "name": "通信效率对照",
            "kind": "core"
          },
          {
            "id": "E12-23",
            "name": "模型版本与恢复",
            "kind": "core"
          },
          {
            "id": "E12-24",
            "name": "隐私声明边界",
            "kind": "core"
          }
        ]
      }
    ]
  },
  {
    "id": "E13",
    "name": "VLA 与具身智能（进阶专题）",
    "stage": "extension",
    "groups": [
      {
        "id": "E13-chapter-01",
        "name": "从多模态感知到动作策略",
        "topics": [
          {
            "id": "E13-01",
            "name": "VLA：视觉、语言与动作",
            "kind": "advanced"
          },
          {
            "id": "E13-02",
            "name": "机器人状态、坐标与动作空间",
            "kind": "advanced"
          },
          {
            "id": "E13-03",
            "name": "示范轨迹与时序对齐",
            "kind": "advanced"
          },
          {
            "id": "E13-04",
            "name": "行为克隆与动作分块",
            "kind": "advanced"
          }
        ]
      },
      {
        "id": "E13-chapter-02",
        "name": "SmolVLA 小实验与仿真验收",
        "topics": [
          {
            "id": "E13-05",
            "name": "SmolVLA 模型与数据适配",
            "kind": "advanced"
          },
          {
            "id": "E13-06",
            "name": "VLA 小规模微调与基线",
            "kind": "advanced"
          },
          {
            "id": "E13-07",
            "name": "闭环执行与任务成功率",
            "kind": "advanced"
          },
          {
            "id": "E13-08",
            "name": "VLA 项目交付与硬件边界",
            "kind": "advanced"
          }
        ]
      }
    ]
  }
]

export const CURRICULUM_TOPICS = CURRICULUM_MODULES.flatMap(module => module.groups.flatMap(group => group.topics))
export const TENSOR_LESSON_CHAPTERS: Record<string, string> = {
  'tensor-create': 'C04-chapter-02',
  'tensor-shape': 'C04-chapter-04',
  'tensor-broadcast': 'C04-chapter-05',
  'tensor-matmul': 'C04-chapter-05',
  'tensor-autograd': 'C04-chapter-07',
  'tensor-step': 'C04-chapter-08',
}
export function curriculumEntry(id: string) {
  for (const module of CURRICULUM_MODULES) for (const group of module.groups) {
    const topic = group.topics.find(item => item.id === id)
    if (topic) return { module, group, topic }
  }
}
