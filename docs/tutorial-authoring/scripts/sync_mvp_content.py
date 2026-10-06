"""Build the application lesson payload from reviewed MVP manuscripts. No user data is touched."""
from pathlib import Path
import json
import re
import shutil

ROOT = Path(__file__).resolve().parents[3]
MVP = ROOT / 'docs/tutorial-authoring/mvp'
PACKS = ['01-文件与路径', '02-Python基础', '03-基础运算', '04-Tensor创建']
catalog_text = (ROOT / 'src/data/researchCatalog.ts').read_text(encoding='utf-8')
catalog = json.JSONDecoder().raw_decode(catalog_text.split('export const CURRICULUM_MODULES: CurriculumModule[] =', 1)[1].lstrip())[0]
entries = {t['id']: (m, g, t) for m in catalog for g in m['groups'] for t in g['topics']}
chapters, topics, exercises = {}, {}, []

def read(pack, name):
    return (MVP / PACKS[pack] / name).read_text(encoding='utf-8')

def ids(module, *numbers):
    return [f'{module}-g01-{n:02}' for n in numbers]

def span(module, first, last):
    return ids(module, *range(first, last + 1))

def clean(text, pack, primary):
    # Convert editorial links to in-app navigation; assets only contain student examples.
    def link(match):
        label, target = match.groups()
        if target.startswith(('https://', 'http://', '#')):
            return match.group(0)
        if '题单' in target:
            return f'[{label}](#practice:{primary})'
        if '02-Python基础' in target:
            return f'[{label}](#knowledge:C01-g01-01)'
        if 'chapters/' in target:
            number = int(Path(target).name.split('-')[0])
            start = [1, 11, 20, 23, 29, 36, 39, 46][number - 1]
            return f'[{label}](#knowledge:C01-g01-{start:02})'
        if target.startswith('examples/'):
            return f'[{label}](/tutorial-assets/{PACKS[pack]}/{target})'
        if '审核' in target or '汇总' in target or 'reference/' in target:
            return label
        if target.endswith('教程.md'):
            return f'[{label}](#knowledge:{primary})'
        return label
    text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, text)
    text = re.sub(r'^.*(?:本稿|本批|教材草案).*?(?:尚未|没有接入程序|不代表课程进度).*$\n?', '', text, flags=re.M)
    text = re.sub(r'^运行环境需要已安装 PyTorch；本交付.*$', '运行环境需要已安装 PyTorch。请在环境菜单选择能成功运行 `import torch` 的 Python 解释器；本章只使用 CPU。', text, flags=re.M)
    text = re.sub(r'^本章配套：.*$', f'先读正文、跟做，再完成[本章固定题单](#practice:{primary})。', text, flags=re.M)
    return text.strip()

def install_chapter(pack, path, topic_ids, excerpt_pattern=None, intro=''):
    first = topic_ids[0]
    group = entries[first][1]
    assert all(entries[t][1]['id'] == group['id'] for t in topic_ids), 'Use live catalog chapter boundaries'
    text = clean(intro + read(pack, path), pack, first)
    if pack == 3:
        blocks = re.split(r'(?=^#{2,3} )', text, flags=re.M)
        text = '\n\n'.join(b for b in blocks if not re.search(r'^### C04-g01-',b) or any(re.search(r'^### '+re.escape(t)+r'\b',b) for t in topic_ids))
        text = re.sub(r'^## 子章[^\n]*\n?', '', text, flags=re.M)
    chapters[group['id']] = {'id': group['id'], 'title': group['name'], 'text': text,
        'assets': [{'name': p.name, 'url': f'/tutorial-assets/{PACKS[pack]}/examples/{p.name}'}
                   for p in sorted((MVP / PACKS[pack] / 'examples').glob('*')) if p.is_file() and p.suffix in {'.py','.txt','.bmp','.md'}]}
    blocks = re.split(r'(?=^#{2,3} )', text, flags=re.M)
    for topic_id in topic_ids:
        if excerpt_pattern:
            matches = [b for b in blocks if excerpt_pattern(topic_id, b)]
        else:
            matches = [b for b in blocks if topic_id in b and b.startswith(('## ','### '))]
        # Python groups teach related atomic points together; retain their full logical section.
        excerpt = '\n\n'.join(matches) or text
        if pack == 0:
            preparation = next(b for b in blocks if b.startswith('## 准备一个专用练习目录'))
            excerpt = preparation + '\n\n' + excerpt
        if pack == 3:
            preparation = next(b for b in blocks if b.startswith('## 开始前'))
            excerpt = preparation + '\n\n' + excerpt
            if int(topic_id.rsplit('-',1)[1]) > 4:
                context = read(3,'教程.md').split('### C04-g01-04 · 矩阵 Tensor')[1].split('### C04-g01-05')[0]
                excerpt = '## 本节示例上下文\n\n' + context.strip() + '\n\n' + excerpt
        summary = next((b for b in blocks if re.match(r'^## (?:复习|本节)小结', b)), '')
        if summary and summary not in excerpt:
            excerpt += '\n\n' + summary
        topics[topic_id] = {'chapterId': group['id'], 'tutorial': excerpt}

install_chapter(0, '教程.md', span('C00', 1, 7))
python_ranges = [(1,10),(11,19),(20,22),(23,28),(29,35),(36,38),(39,45),(46,49)]
python_intro = read(1, '教程.md').split('## 学习顺序')[0] + '\n## 怎样运行\n' + read(1, '教程.md').split('## 怎样运行')[1].split('## 复习小结')[0]
for index, path in enumerate(sorted((MVP / PACKS[1] / 'chapters').glob('*.md'))):
    first, last = python_ranges[index]
    install_chapter(1, 'chapters/' + path.name, span('C01', first, last), intro=python_intro if index == 0 else '')
install_chapter(2, '教程.md', span('C02', 1, 10))
# Each Tensor topic retains its own atomic section, while the full chapter is available on demand.
install_chapter(3, '教程.md', span('C04', 1, 11))
install_chapter(3, '教程.md', span('C04', 12, 25))

def section(pack, key):
    text = read(pack, '题单.md')
    match = re.search(r'^### ' + re.escape(key) + r'\b[^\n]*\n([\s\S]*?)(?=^### |^## |\Z)', text, re.M)
    if not match:
        raise ValueError(key)
    title = re.search(r'^### ([^\n]+)', match.group(0)).group(1)
    body = match.group(1).strip()
    body = re.sub(r'^关联[^\n]*\n?', '', body).strip()
    body = re.sub(r'^文件：.*$', '', body, flags=re.M)
    return title, body

def quiz(pack, key, related, options=None, correct=None, explanation='', rubric=None, pass_score=100, statement=None):
    title, body = section(pack, key) if statement is None else (key, statement)
    kind = 'short' if rubric else 'boolean' if options is None else 'multiple' if len(correct) > 1 else 'single'
    if kind == 'boolean':
        opts = [{'id':'true','text':'正确'}, {'id':'false','text':'错误'}]
        answer = [str(correct[0]).lower()]
    else:
        opts = [{'id':chr(65+i),'text':s} for i,s in enumerate(options or [])]
        answer = correct or []
    if options:
        body = re.split(r'(?:\s|^)[- ]*A\.\s', body)[0].strip()
    record = base(pack, key, title, body, related)
    record['quiz'] = {'kind':kind,'options':opts,'correct':answer,'explanation':explanation,
        'referenceAnswer':explanation if rubric else '', 'rubric':[{'id':f'r{i+1}','criterion':s,'points':p} for i,(s,p) in enumerate(rubric or [])], 'passScore':pass_score}
    exercises.append(record)

def base(pack, key, title, body, related):
    return {'id':f'foundation:mvp:{pack}:{key}', 'lessonId':related[0], 'relatedLessonIds':related,
        'title':title, 'statement':body, 'requirements':[], 'starter':'', 'tests':'', 'hints':[],
        'observations':[], 'mode':'blank','source':'builtin','createdAt':0}

def code(pack, key, related):
    title, body = section(pack, key)
    common = ''
    if pack == 2:
        common = read(pack,'题单.md').split('## 编码题')[1].split('### M11')[0]
    if pack == 3:
        common = '前置：Python 函数、字典与元组。只使用 CPU，环境需安装 PyTorch。'
    e = base(pack,key,title,body + '\n\n' + common.strip(),related)
    e.update(starter=read(pack,f'exercises/{key}/solution.py'),tests=read(pack,f'exercises/{key}/check.py'),mode='fill',tier='function',verification='auto')
    exercises.append(e)

# Fixed questions are explicit, reviewed mappings; answers are never extracted into tutorial prose.
quiz(0,'F01',ids('C00',1),['文件只能保存文字。','文件保存数据，文件名帮助辨认它。','改文件名就一定改了文件内容。','没有内容的文件不能存在。'],['B'],'文件可保存多种数据；名字与内容分开，空文件也存在。')
quiz(0,'F02',ids('C00',1,2),['不同文件夹中可以有同名文件。','编辑器里看到了新文字，足以证明磁盘文件已更新。','复制文件到另一文件夹后，可以修改副本并保留原件。','文件夹可以包含其他文件夹。'],['A','C','D'],'保存状态需确认；复制后修改的是副本，两者路径不同。')
quiz(0,'F03',ids('C00',3),correct=[False],explanation='重命名改变名称，不按 PDF 规则生成内部数据。')
quiz(0,'F04',ids('C00',4),['文本文件不以字节存储。','图片用记事本打开显示杂乱字符，说明图片一定损坏。','图片通常需要图像软件按相应格式解释，不能当普通文本阅读。','只要文档中有文字，内部就一定是纯文本格式。'],['C'],'文本同样以字节存储；不能凭乱码判损坏。')
quiz(0,'F05',ids('C00',5,6),['`.\\记录.txt`','`..\\记录.txt`','`.\\notes\\记录.txt`','`D:\\AI入门练习\\记录.txt`（绝对路径）'],['B'],'.. 先到父目录，再找原件；D 不是相对路径。')
quiz(0,'F06',ids('C00',5,6,7),explanation='先读到“根目录”，后读到“副本”；相对路径从当前工作目录出发。在 notes 用 ..\\记录.txt 读取原件。程序存放目录不保证是工作目录，应实际查看。',rubric=[('两次结果正确',25),('解释相对路径与起点变化',25),('给出父目录路径',25),('区分程序存放目录与工作目录，提出实际检查',25)],pass_score=75)
for key in ['F07','F08']:
    title, body = section(0,key)
    e = base(0,key,title,body,span('C00',1,4) if key=='F07' else span('C00',5,7))
    e['toolTask'] = {'rubric': read(0,'题单.md').split(f'### {key} 证据验收')[1].split('### ')[0].strip()}
    e['verification'] = 'self'
    exercises.append(e)

quiz(1,'PY-Q01',span('C01',1,10),['`a + b`','`a + str(b)`','`int(a) + b`','`a == b`'],['C'],'A 类型不匹配，B 是文本 "34"，D 是 False。')
quiz(1,'PY-Q02',span('C01',11,19),['`x[-1]` 是 30。','`x[1:3]` 是 `[20, 30]`。','`x[3]` 是空列表。','`set([1, 1, 2])` 只有两个不同元素。'],['A','B','D'],'单个索引 3 超界报错，不会返回空列表。')
quiz(1,'PY-Q03',span('C01',23,27)+ids('C01',45,46),['`[2]`','`[1, 2]`','`None`','一定报错'],['B'],'默认列表在定义时创建一次；推荐 None 缺省并在函数内建立新列表。')
quiz(1,'PY-Q04',span('C01',28,38)+ids('C01',48),['`open(path, "w")` 可能覆盖已有内容。','类型标注会自动拒绝所有错误输入。','CSV 字段可以包含逗号，宜使用 csv 模块。','所有验收失败都代表代码产生异常。'],['A','C'],'标注不自动执行校验；结果错误也可能没有异常。')
quiz(1,'PY-S01',ids('C01',26,36,37,38,47,49),explanation='空列表长度为 0 导致除零。可约定返回 None，或抛 ValueError 拒绝空输入；应明确接口。删除 print 不改变出错计算。',rubric=[('解释空列表除零',30),('给出明确缺省结果契约',20),('给出拒绝输入契约',20),('解释 print 与函数计算的区别',30)],pass_score=80)
quiz(1,'PY-S02',ids('C01',15)+span('C01',39,46),explanation='每个实例在 __init__ 创建自己的列表。b=a 共享外层对象；浅复制产生外层但共享内层。可用 deepcopy 隔离嵌套修改，注意成本与适用范围。',rubric=[('实例独立列表',30),('赋值共享外层',20),('浅复制仍共享内层',20),('深复制与边界',30)],pass_score=80)
code(1,'PY-C01',span('C01',1,11)+span('C01',15,26)+ids('C01',47,49))
code(1,'PY-C02',span('C01',12,15)+span('C01',23,27)+span('C01',39,45)+ids('C01',47))
code(1,'PY-C03',ids('C01',13,19)+span('C01',23,38)+span('C01',47,49))
code(1,'PY-C04',ids('C01',13,15)+span('C01',23,27)+span('C01',45,49))

math_questions = [
 ('M01 单选：带符号数的大小','−2、−5、0 从小到大排列是？',['−5、−2、0','0、−2、−5','−2、−5、0'],['A'],'数轴越向右数越大。'),
 ('M02 判断：分数相加','1/2 + 1/3 = 2/5。',None,[False],'通分后为 5/6。'),
 ('M03 多选：数值表示','哪些说法正确？',['浮点数可以近似表示某些小数。','Decimal 一切运算都精确。','Fraction(1,3) 可以精确表示三分之一。','所有计算结果都应该用 == 判断。'],['A','C'],'不同表示各有精度条件。'),
 ('M04 单选：比例分配','总量 20 按 2:3 分成两份，第一份是？',['8','20×2/3','12'],['A'],'第一份占 2/(2+3)。'),
 ('M05 单选：增长率','100 增至 120 的增长率是？',['20%','120%','0.2%'],['A'],'相对旧值增长 20/100。'),
 ('M06 判断：绝对值','误差 −4 与 +4 的绝对值相同，但方向信息不同。',None,[True],'绝对值保留大小，去掉方向。'),
 ('M07 单选：乘方顺序','Python 的 (-2) ** 2 与 -2 ** 2 分别是？',['4、−4','4、4','−4、−4'],['A'],'幂优先于一元负号。'),
 ('M08 多选：平方根','哪些说法正确？',['√9 = 3。','y²=9 的实数解只有 3。','本章 math.sqrt 的实数输入需要非负。','√2 的浮点表示是近似值。'],['A','C','D'],'平方根符号取非负根，方程可有两个解。'),
 ('M09 单选：指数','math.exp(0) 是？',['0','1','e'],['B'],'e⁰ = 1。')]
for n,(title,statement,options,correct,explanation) in enumerate(math_questions,1):
    quiz(2,f'M{n:02}',ids('C02',n),options,correct,explanation,statement=statement)
    exercises[-1]['title']=title
quiz(2,'M10 简答：对数与条件',ids('C02',10),explanation='2³=8。实数 log_b(x) 要求 x>0、b>0 且 b≠1。',rubric=[('说明 2³=8',40),('说明 x>0',30),('说明 b>0 且 b≠1',30)],pass_score=60,statement='解释 log₂(8)=3，并说明实数 log_b(x) 对 x 与 b 的约束。')
code(2,'M11',ids('C02',4,5))
code(2,'M12',ids('C02',1,6,7))
code(2,'M13',ids('C02',2,3,8,9,10))

quiz(3,'Q01',span('C04',2,9),['ndim=24，numel=3','ndim=3，numel=24','ndim=4，numel=9','ndim=2，numel=12'],['B'],'有三条轴，元素数为 2×3×4=24。')
quiz(3,'Q02',span('C04',2,9),['shape () 的 Tensor 维数为 0，但元素数为 1。','shape (3,) 与 (1,3) 的轴结构完全相同。','shape (0,3) 的维数为 2，但元素数为 0。','轴 0 总是代表样本。'],['A','C'],'标量没有轴但有值；零长度轴使元素数为零；轴语义由应用约定。')
quiz(3,'Q03',span('C04',15,18),['都是 (2,3)','(2,) 与 (2,3)','(2,3) 与 (2,)','都是 (2,)'],['B'],'tensor 的输入是数据，ones 的参数是形状。')
quiz(3,'Q04',ids('C04',10,11,12,23,24),['整数列表显式指定 float32，可以得到浮点张量。','默认浮点类型一经启动便不能改变。','打印结果相似，就说明 dtype 相同。','float32 丢失的信息不保证转为 float64 后恢复。'],['A','D'],'显式类型可覆盖推断；默认类型可改；扩展精度不保证找回丢失信息。')
quiz(3,'Q05',ids('C04',19,20),['[0,1,2,3] 与 [0,2,4]','[0,1,2,3,4] 与 [0,3]','[0,2,4] 与 [0,1,2]','两者相同'],['A'],'arange 按步长排除终点，linspace 按点数包含两端。')
quiz(3,'Q06',ids('C04',21,25),correct=[False],explanation='种子需结合生成器、调用顺序和环境；跨版本、平台和 CPU/GPU 不保证一致。')
quiz(3,'Q07',ids('C04',1,5,8,10,12,13,14,22),explanation='Tensor 与 ndarray 是不同类型。shape、dtype、device 不能互推；ones_like 借用属性但填入 1。设备移动需要可用环境；CPU 足够。浮点验收按容差比较，轴语义由数据约定。',rubric=[('区分类型',15),('属性独立性',20),('like 行为',15),('设备前置与 CPU 路线',20),('精度与容差',20),('轴的业务含义',10)],pass_score=70)
code(3,'T01',span('C04',2,11)+ids('C04',15,24))
code(3,'T02',ids('C04',13,16,17,18,23,24))
code(3,'T03',ids('C04',19,20,21,24,25))
code(3,'T04',ids('C04',10,11,12,13,14,22,24))

assert len(topics)==91 and len(exercises)==42
assert len({e['id'] for e in exercises})==42
assert all(t in topics for e in exercises for t in e['relatedLessonIds'])
for pack in PACKS:
    for p in (MVP / pack / 'examples').glob('*'):
        if p.is_file() and p.suffix in {'.py','.txt','.bmp','.md'}:
            destination=ROOT/'public/tutorial-assets'/pack/'examples'/p.name
            destination.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(p,destination)
output=ROOT/'src/data/mvpContent.json'
output.write_text(json.dumps({'chapters':chapters,'topics':topics,'exercises':exercises},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Integrated {len(chapters)} chapters, {len(topics)} topics, {len(exercises)} fixed exercises.')
