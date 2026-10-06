import type { GeneratedExercise } from '../utils/researchGeneration'
import type { KnowledgeQuiz } from '../utils/knowledgeQuiz'
import { MVP_EXERCISES, MVP_TOPICS, mvpRequiredIds } from './mvpLessons'

interface FixedQuestion { key:string; title:string; statement:string; quiz:KnowledgeQuiz; optional?:boolean }
export interface FoundationLesson { id:string; demo?:'files'|'signed'; tutorial:string; questions:FixedQuestion[] }
function choice(key:string,title:string,statement:string,options:string[],correct:number[],explanation:string,kind:'single'|'multiple'='single'):FixedQuestion {
  return {key,title,statement,quiz:{kind,options:options.map((text,i)=>({id:String(i+1),text})),correct:correct.map(String),explanation,referenceAnswer:'',rubric:[],passScore:100}}
}
function judgment(key:string,title:string,statement:string,correct:boolean,explanation:string):FixedQuestion {
  return {key,title,statement,quiz:{kind:'boolean',options:[{id:'true',text:'正确'},{id:'false',text:'错误'}],correct:[String(correct)],explanation,referenceAnswer:'',rubric:[],passScore:100}}
}
function short(key:string,title:string,statement:string,referenceAnswer:string,criteria:string[]):FixedQuestion {
  return {key,title:'选做简答 · '+title,statement,optional:true,quiz:{kind:'short',options:[],correct:[],referenceAnswer,explanation:referenceAnswer,rubric:criteria.map((criterion,i)=>({id:'r'+i,criterion,points:50})),passScore:60}}
}
export const FOUNDATION_LESSONS:Record<string,FoundationLesson>={
  'C00-g01-01':{
    id:'C00-g01-01',demo:'files',tutorial:`## 这一节要学会什么

从零理解文件是什么，区分文件名与内容，知道编辑后为什么要保存，并识别“改扩展名”和“转换格式”的区别。不需要安装 Python，也不需要写代码。

## 1. 文件：有名字、能保存的一份数据

把电脑里的文件想成一个有标签的记录本。标签帮助你找到它，里面的内容才是记录的数据。例如，笔记、照片、论文 PDF 和 Python 程序都可以作为文件保存。

更准确地说，文件把数据按某种格式存储起来，程序根据格式读取和解释它。文本文件可以保存文字；图片文件保存用于还原图像的数据。文件大小通常以字节（B）衡量，空文件也可以存在。

文件夹用来组织文件；路径用来说明文件在哪里。这两个概念会在后面的知识点详细学习。本节只需要知道：同名文件可能存在于不同文件夹中，光知道名字不一定能找到它。

## 2. 文件名、扩展名与内容

以 \`notes.txt\` 为例，\`notes\` 是名字的主体，最后的 \`.txt\` 通常称为扩展名。扩展名帮助人和程序判断可能的文件类型，但它不保证内部内容一定符合该格式。

| 例子 | 常见用途 |
| --- | --- |
| notes.txt | 普通文本 |
| lesson.md | Markdown 文本 |
| solution.py | Python 源代码文本 |
| paper.pdf | PDF 文档 |

有些文件没有扩展名。Windows 有时会隐藏已知类型的扩展名，所以屏幕上的名字可能不是完整名字。后续实际管理文件时，要先确认是否显示扩展名。

**把 notes.txt 改名为 notes.pdf，不会把文本内容变成 PDF。** 改名只改变名称。真正转换格式要由合适的程序读取原内容，再按目标格式生成文件。

## 3. 编辑与保存是两件事

打开文件后，编辑器通常让你先修改一份正在编辑的内容。如果没有保存，已保存的版本可能仍是旧内容。关闭或断电时，未保存的修改可能丢失；某些程序有自动保存或恢复功能，但不能在不确认的情况下依赖它们。

**保存**一般更新当前文件的内容；**另存为**通常允许用新名称或新位置保存另一份文件。具体行为由程序决定。本节模拟只演示“编辑 → 保存 → 再次读取”这条过程。

## 4. 跟着做一个文件实验

1. 在下面的模拟编辑器中，把内容改为“今天认识了文件”。注意已保存内容还没有变化。
2. 点击“保存模拟文件”，再点击“从已保存版本重新打开”。你应该能读到刚才保存的文字。
3. 再写一句“这句话还没保存”，直接重新打开。新的未保存文字会消失，读取到的是上一次保存的版本。
4. 把扩展名改成 pdf，观察文件名变化，而保存的正文没有自动转成 PDF。

这个实验只操作页面中的虚拟文件，不会创建、覆盖或删除电脑上的真实文件。

## 5. 为什么科研学习需要它

代码、实验配置、数据和论文都是文件。分清哪个是正在编辑的版本、哪个是已经保存的版本，可以避免运行旧代码或误以为实验结果已经记录。可靠的学习记录从“保存并重新检查”开始。

---

## 本节小结

- 文件用于保存数据；名字用于辨认，内容才是实际数据。
- 扩展名提示可能的类型，改名不能代替格式转换。
- 编辑不一定立即更新已保存内容；保存后重新打开，可以检查保存是否成功。
- 后续继续学习文件夹、路径、复制与备份。
`,questions:[
      choice('meaning','文件保存什么','下面对文件最合适的理解是？',['用来保存数据的一份有名字的对象','只是一张图片','电脑上所有软件的总称'],[1],'文件可保存文字、图像、程序等数据。'),
      choice('name','识别扩展名','文件名为 notes.txt，通常所说的扩展名是哪一部分？',['notes','.txt','notes.txt 的全部内容'],[2],'通常把最后一个点及其后缀 .txt 看作扩展名。'),
      judgment('convert','改名能否转换格式','把 notes.txt 重命名为 notes.pdf，就能保证它成为有效的 PDF 文档。',false,'重命名不转换内部数据；有效 PDF 需要符合 PDF 格式。'),
      choice('save','读取哪个版本','模拟文件已保存“第一版”。你在编辑区改为“第二版”，没有保存就点击“从已保存版本重新打开”。读到什么？',['第一版','第二版','一定是空白'],[1],'这个模拟按已保存内容重新加载，未保存修改不会进入保存版本。'),
      choice('habits','可靠的文件操作','以下哪些说法正确？（多选）',['保存后重新打开，可以检查已保存内容','文件只能保存文字','同名文件可以在不同文件夹里','扩展名一定能保证内部格式正确'],[1,3],'文件有多种类型；扩展名是线索，不能保证内部格式。不同文件夹可有同名文件。','multiple'),
      short('explain','解释保存与改名','用自己的话解释：为什么编辑后要保存？为什么改扩展名不能替代格式转换？','编辑区的修改不一定已写入保存版本；保存才能让下一次读取获得修改后的内容。扩展名只是名称的一部分，格式转换需要改变或重新生成内部数据。',['说明编辑内容与已保存版本可能不同，并解释保存的作用','说明重命名不改变内部数据，转换格式需要按目标格式生成内容'])
    ]
  },
  'C02-g01-01':{
    id:'C02-g01-01',demo:'signed',tutorial:`## 这一节要学会什么

理解正数、负数与零，把数放到数轴上，比较大小，并用“余额变化”理解加法、减法和负号。不需要先学公式推导。

## 1. 正负号描述相对于基准的位置或方向

温度以 0°C 为基准，5°C 在它之上，−5°C 在它之下。收支记录可以约定收入为正、支出为负。正负并不是“好坏”，而是相对于约定基准的不同方向。

大于 0 的数是正数，小于 0 的数是负数。0 既不是正数，也不是负数。正数的加号常省略，所以 +3 与 3 表示同一个数；负数的负号不能随便省掉。

## 2. 数轴：把数字变成位置

画一条直线，选定原点 0，规定向右为正方向，并固定单位长度，就得到数轴。正数在 0 的右边，负数在左边。

沿数轴从左向右，数越来越大。因此 −2 大于 −5，尽管 5 比 2 大。比较负数时，要比较它们的位置，不能只看去掉负号后的数字。

**相反数**：位置关于 0 对称的一对数，例如 3 与 −3。它们相加为 0；0 的相反数还是 0。

**绝对值**：一个数到 0 的距离。例如 |−3| = 3，|3| = 3，|0| = 0。距离不为负，因此绝对值总是大于或等于 0。

## 3. 加法：从起点按变化量移动

想象当前余额是 2 元，收入 3 元：从 2 向右移动 3，得到 5。若支出 5 元，就把变化量记作 −5，从 2 向左移动 5，得到 −3。

\`新余额 = 原余额 + 变化量\`

- 2 + 3 = 5。
- 2 + (−5) = −3。
- (−2) + (−3) = −5。

同号相加时，绝对值相加，保留共同符号。异号相加时，可以先把相互抵消的部分去掉，剩余部分的方向决定符号。例如 5 + (−3) = 2，而 3 + (−5) = −2。

## 4. 减法：加上减数的相反数

\`a − b = a + (−b)\`

2 − 3 = 2 + (−3) = −1。2 − (−3) = 2 + 3 = 5。括号帮助我们分清作为运算的减号与表示负数的负号。现在先理解加减法；乘除法的符号规则会在后续知识点学习。

注意，−3 作为一个数时，负号表示它在零的左边；5 − 3 中的减号则表示做减法。它们使用相同的符号，但在表达式中的作用不同。

## 5. 做一个收支与数轴实验

1. 在下面实验中，把原余额设为 2，变化量设为 −5，核对结果是否为 −3。
2. 保持原余额为 2，把变化量改为 +5，观察移动方向与结果。
3. 把原余额设为 −4，变化量设为 +4，观察恰好回到 0。
4. 比较 −5 与 −2 在数轴的位置，再看它们的绝对值。区分“数更大”和“离零更远”。

这里的余额允许为负，用来模拟欠款。不是所有实际账户都允许透支，数学模型中的规则要和现实场景分清。

## 6. 后面会在哪里用到

实验误差、温度差、坐标和模型参数都可能带符号。例如预测值减去真实值得到的误差，可以用正负表示预测偏高还是偏低。具体误差公式会在后续课程学习；本节先建立方向和大小的直觉。

---

## 本节小结

- 正数 > 0，负数 < 0，0 不属于二者。
- 数轴上越靠右，数越大；负数也遵循这条规则。
- 相反数关于零对称，相加为零；绝对值表示到零的距离。
- 加上正数向右移动，加上负数向左移动；减去一个数等于加上它的相反数。
`,questions:[
      choice('zero','零属于哪类','下面关于 0 的说法正确的是？',['是正数','是负数','既不是正数，也不是负数'],[3],'正数严格大于 0，负数严格小于 0。'),
      choice('order','比较负数','下面哪个数最大？',['−5','−2','−8'],[2],'数轴上 −2 在另外两个数的右侧，所以最大。'),
      choice('budget','余额变化','原余额为 2 元，本次变化量为 −5 元。按“新余额 = 原余额 + 变化量”，新余额是多少？',['7 元','−3 元','3 元'],[2],'2 + (−5) = −3，从 2 向左移动 5 个单位。'),
      judgment('subtract','减去负数','2 − (−3) = 5。',true,'减去一个数等于加上其相反数，因此 2 − (−3) = 2 + 3 = 5。'),
      choice('distance','相反数与距离','下面哪些说法正确？（多选）',['−4 的相反数是 4','|−4| = −4','−5 > −2','|−5| > |−2|'],[1,4],'相反数关于 0 对称。绝对值为到 0 的距离，−5 离零更远，但 −5 小于 −2。','multiple'),
      short('reason','解释负数的大小','为什么 −2 大于 −5，但 |−2| 小于 |−5|？请分别从位置和距离解释。','数轴上 −2 在 −5 的右侧，所以 −2 更大。−2 到零的距离为 2，−5 到零的距离为 5，所以前者的绝对值更小。',['用数轴上左右位置解释 −2 > −5','用到零的距离解释 |−2| < |−5|'])
    ]
  }
}
for(const [id,topic] of Object.entries(MVP_TOPICS)){
  FOUNDATION_LESSONS[id]={...FOUNDATION_LESSONS[id],id,tutorial:topic.tutorial,questions:FOUNDATION_LESSONS[id]?.questions??[]}
}
export function foundationExercises():GeneratedExercise[]{
  return [...Object.values(FOUNDATION_LESSONS).flatMap(lesson=>lesson.questions.map(question=>({id:`foundation:${lesson.id}:${question.key}`,lessonId:lesson.id,title:question.title,statement:question.statement,quiz:question.quiz,requirements:[],starter:'',tests:'',hints:[],observations:[],mode:'blank' as const,source:'builtin' as const,createdAt:0}))),...MVP_EXERCISES]
}
export function foundationRequiredIds(id:string){
  const legacy=FOUNDATION_LESSONS[id]?.questions.filter(q=>!q.optional)
  return legacy?.length?legacy.map(q=>`foundation:${id}:${q.key}`):mvpRequiredIds(id)
}
