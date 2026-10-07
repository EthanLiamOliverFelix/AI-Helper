import authoredCards from './knowledgeCards.json'
import sourceData from './knowledgeCardSources.json'
export interface KnowledgeCard {
 id:string;name:string;moduleId:string;chapterId:string;status:'outline-v1';knowledge:string[];acceptance:string[];practice:string[];sourceIds:string[];readingHint:string
}
export interface KnowledgeSource {title:string;url:string;language:string;level:string;checkedAt:string}
export const KNOWLEDGE_CARDS:Record<string,KnowledgeCard>=authoredCards as Record<string,KnowledgeCard>
export const KNOWLEDGE_SOURCES:Record<string,KnowledgeSource>=sourceData
const legacyTopics:Record<string,string[]>={
 'tensor-create':['张量轴','张量维数','shape','numel','dtype','device','torch.tensor','torch.zeros','torch.ones','torch.full','torch.arange','torch.linspace','随机张量创建','like 系列创建'],
 'tensor-shape':['reshape','view','transpose','permute','张量连续性','unsqueeze','squeeze','stack','cat'],
 'tensor-broadcast':['逐元素运算','广播规则','按轴归约','keepdim'],
 'tensor-matmul':['矩阵乘法','批量矩阵乘法','线性层维度约定'],
 'tensor-autograd':['计算图','requires_grad','叶子张量','backward','梯度累积','no_grad','detach'],
 'tensor-step':['清空梯度','手动参数更新'],
}
export function knowledgeCardFor(id:string):KnowledgeCard|undefined{
 if(KNOWLEDGE_CARDS[id])return KNOWLEDGE_CARDS[id]
 const names=legacyTopics[id]
 if(!names)return undefined
 const children=names.map(name=>Object.values(KNOWLEDGE_CARDS).find(card=>card.moduleId==='C04'&&card.name===name)).filter((card):card is KnowledgeCard=>!!card)
 const first=children[0]
 if(!first)return undefined
 return {...first,id,name:names.join('、'),knowledge:children.map(card=>`${card.name}：${card.knowledge.join('；')}`),acceptance:children.flatMap(card=>card.acceptance),readingHint:'按列出的原子知识点查阅 Tensor 官方文档；不以某一道固定张量题的输出代替整体能力目标。'}
}
export function knowledgeCardContext(id:string):string|undefined{
 const card=knowledgeCardFor(id)
 if(!card)return undefined
 // Goals are supplied directly; URLs are recommendations, never fetched or treated as source text.
 return JSON.stringify({version:card.status,name:card.name,knowledge:card.knowledge,competencies:card.acceptance,practice:card.practice,boundary:'本卡是能力范围。自主制定具体任务和输入输出，不要求把全部清单一次塞入一道题，不把通过单题等同完全掌握。推荐链接正文未提供，不能声称已经读取。'})
}
