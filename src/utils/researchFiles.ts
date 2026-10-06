import { useLearningPlanStore } from '../stores/learningPlanStore'
import { hasAutomaticCheck } from './exerciseVerification'
import { invoke } from '@tauri-apps/api/core'
import type { DraftFileInfo, NoteDocument } from '../types'
import type { ResearchLesson } from '../data/researchCurriculum'
import { exerciseTier, type GeneratedExercise, type TrainingPlan } from './researchGeneration'
import type { PracticeSet } from './practiceSets'
import { curriculumEntry,CURRICULUM_MODULES } from '../data/researchCatalog'

export async function saveTutorialAssets(chapter:{id:string;assets:{name:string;url:string}[]},onMoved?:(oldPath:string,newPath:string)=>Promise<void>){
  const module=CURRICULUM_MODULES.find(item=>item.groups.some(group=>group.id===chapter.id))
  const group=module?.groups.find(item=>item.id===chapter.id)
  if(!module||!group)throw new Error('找不到样例所属小章。')
  const root=await invoke<string>('workspace_root_path')
  const safe=(text:string)=>text.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,60)
  const entries=(path:string)=>invoke<{path:string;name:string;isDirectory:boolean}[]>('list_workspace_entries',{rootPath:path,showHidden:true})
  const ensure=async(parentPath:string,name:string)=>{
    const found=(await entries(parentPath)).find(item=>item.name.toLowerCase()===name.toLowerCase())
    if(found&&!found.isDirectory)throw new Error(`同名文件占用了样例目录：${name}`)
    return found?.path??await invoke<string>('create_workspace_folder',{parentPath,name})
  }
  const samples=await ensure(root,'教程样例')
  // Only archive directories created by the former sample exporter. Preserve every copy.
  if(onMoved){
    const chapterIds=CURRICULUM_MODULES.flatMap(item=>item.groups.map(group=>group.id))
    const oldFolders=(await entries(root)).filter(item=>item.isDirectory&&chapterIds.some(id=>item.name.startsWith(`教程样例-${id}-`)&&/^[a-z0-9]+-[0-9a-f]{8}$/.test(item.name.slice(`教程样例-${id}-`.length))))
    if(oldFolders.length){
      const archive=await ensure(samples,'历史副本')
      for(const old of oldFolders){
        const newPath=await invoke<string>('paste_workspace_entry',{sourcePath:old.path,destinationPath:archive,cut:true})
        await onMoved(old.path,newPath)
      }
    }
  }
  const modulePath=await ensure(samples,safe(`${module.id} ${module.name}`))
  const parent=await ensure(modulePath,safe(`${group.id} ${group.name}`))
  const existing=await entries(parent)
  for(const asset of chapter.assets){
    const found=existing.find(item=>item.name.toLowerCase()===asset.name.toLowerCase())
    if(found){if(found.isDirectory)throw new Error(`同名目录占用了样例文件：${asset.name}`);continue}
    const response=await fetch(asset.url)
    if(!response.ok)throw new Error(`无法读取样例：${asset.name}`)
    const bytes=Array.from(new Uint8Array(await response.arrayBuffer()))
    await invoke('create_tutorial_asset',{parentPath:parent,name:asset.name,bytes})
  }
  window.dispatchEvent(new CustomEvent('research-workspace-organized',{detail:{modulePath:parent}}))
  return parent
}

export async function createCatalogExerciseFiles(exercise:GeneratedExercise){
  const entry=curriculumEntry(exercise.lessonId)
  if(!entry||exercise.quiz||exercise.toolTask)throw new Error('该题目不是目录中的编码练习。')
  const root=await invoke<string>('workspace_root_path')
  const safe=(text:string)=>text.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,45)
  const ensure=async(parentPath:string,name:string)=>{
    const entries=await invoke<{path:string;name:string;isDirectory:boolean}[]>('list_workspace_entries',{rootPath:parentPath,showHidden:true})
    const found=entries.find(item=>item.isDirectory&&item.name.toLowerCase()===name.toLowerCase())
    return found?.path??await invoke<string>('create_workspace_folder',{parentPath,name})
  }
  let parent=await ensure(root,'推荐计划')
  parent=await ensure(parent,safe(`${entry.module.id} ${entry.module.name}`))
  parent=await ensure(parent,safe(`${entry.group.id} ${entry.group.name}`))
  // Create a fresh revision only when the exercise has no saved path; never overwrite student code.
  const folder=await invoke<string>('create_workspace_folder',{parentPath:parent,name:`${safe(exercise.title)}-${Date.now().toString(36)}-${crypto.randomUUID().slice(0,8)}`})
  const file=await invoke<DraftFileInfo>('create_workspace_file',{parentPath:folder,name:'solution.py',language:'python'})
  await invoke('save_workspace_file',{path:file.path,code:exercise.starter})
  await writeNewText(folder,'check.py',exercise.tests)
  await writeNewText(folder,'README.md',`# ${exercise.title}\n\n${exercise.statement}\n\n保存 solution.py 后使用工具栏“检查答案”验收。\n`)
  window.dispatchEvent(new CustomEvent('research-workspace-organized',{detail:{modulePath:parent}}))
  return file
}

export async function createPracticeSetFiles(set:PracticeSet,exercise:GeneratedExercise){
  const plans=useLearningPlanStore()
  const custom=plans.plans.find(plan=>plan.id===set.planId)
  if(set.planId!=='builtin-research'&&!custom?.workspacePath)throw new Error('学习计划工作区不存在，请先恢复工作区。')
  const root=custom?.workspacePath ?? await invoke<string>('workspace_root_path')
  const safe=(text:string)=>text.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,35)||'加练'
  // A stable batch folder, with a fresh question revision directory on each creation.
  const ensure=async(parentPath:string,name:string)=>{
    const entries=await invoke<{path:string;name:string;isDirectory:boolean}[]>('list_workspace_entries',{rootPath:parentPath,showHidden:true})
    const target=(parentPath.replace(/\\/g,'/').replace(/\/$/,'')+'/'+name).toLowerCase()
    const found=entries.find(item=>item.path.replace(/\\/g,'/').toLowerCase()===target&&item.isDirectory)
    return found?.path??await invoke<string>('create_workspace_folder',{parentPath,name})
  }
  const parent=await ensure(root,'加练题单')
  const setFolder=await ensure(parent,`${safe(set.name)}-${set.id.slice(0,8)}`)
  const folder=await invoke<string>('create_workspace_folder',{parentPath:setFolder,name:`${safe(exercise.title)}-${exercise.id.slice(0,8)}-${Date.now().toString(36)}`})
  const file=await invoke<DraftFileInfo>('create_workspace_file',{parentPath:folder,name:'solution.py',language:'python'})
  await invoke('save_workspace_file',{path:file.path,code:exercise.starter})
  await writeNewText(folder,'check.py',exercise.tests)
  await writeNewText(folder,'README.md',`# ${exercise.title}\n\n${exercise.statement}\n\n使用编辑器的“检查答案”验收，普通运行只运行当前文件。\n`)
  window.dispatchEvent(new CustomEvent('research-workspace-organized',{detail:{modulePath:setFolder}}))
  return file
}

async function writeNewText(parentPath: string, name: string, text: string) {
  const path = await invoke<string>('create_workspace_text', { parentPath, name })
  await invoke('save_workspace_text', { path, text, expected: '' })
}
export function prepareResearchExample(lesson: ResearchLesson, code=lesson.starter, checkCode=lesson.check, sourcePath?:string) {
  const directorySegments=lesson.id.startsWith('user-lesson:')?useLearningPlanStore().pathFor(lesson.id):undefined
  return invoke<DraftFileInfo>('prepare_learning_exercise', {lessonId:lesson.id,code,checkCode,legacyCheckCode:lesson.legacyCheck,sourcePath:sourcePath??null,...(directorySegments?{directorySegments,workspacePath:useLearningPlanStore().pointFor(lesson.id)?.plan.workspacePath}:{})})
}
export async function createGeneratedExerciseFiles(lesson: ResearchLesson, exercise: GeneratedExercise) {
  const base = await prepareResearchExample(lesson)
  const exampleFolder = base.path.slice(0, Math.max(base.path.lastIndexOf('/'), base.path.lastIndexOf('\\')))
  const lessonFolder = exampleFolder.slice(0, Math.max(exampleFolder.lastIndexOf('/'), exampleFolder.lastIndexOf('\\')))
  const safeTitle = exercise.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 24)
  const folder = await invoke<string>('create_workspace_folder', { parentPath: lessonFolder, name: `实验-${safeTitle}-${exercise.id.slice(0, 8)}-${Date.now().toString(36)}` })
  const file = await invoke<DraftFileInfo>('create_workspace_file', { parentPath: folder, name: 'solution.py', language: 'python' })
  await invoke('save_workspace_file', { path: file.path, code: exercise.starter })
  if (exercise.tests) await writeNewText(folder, hasAutomaticCheck(exercise) ? 'check.py' : 'observe.py', exercise.tests)
  const tier = exerciseTier(exercise)
  const steps = tier === 'function' ? '' : `\n\n## ${tier === 'training' ? '训练步骤' : '实施步骤'}\n${exercise.requirements.map(item => `- ${item}`).join('\n')}`
  const observations = tier === 'project' && exercise.observations?.length ? `\n\n## 观察与解释\n${exercise.observations.map(item => `- ${item}`).join('\n')}` : ''
  const usage = hasAutomaticCheck(exercise) ? '使用编辑器的“检查答案”运行 check.py 并自动记录结果。' : '运行代码并自行确认实验结果。'
  const acceptance = exercise.acceptance?.length ? `\n\n## 验收目标\n${exercise.acceptance.map(item => `- ${item}`).join('\n')}` : ''
  await writeNewText(folder, 'README.md', `# ${exercise.title}\n\n${exercise.statement}${steps}${observations}${acceptance}\n\n## 使用\n${usage}\n\n## 提示\n${exercise.hints.map(item => `- ${item}`).join('\n')}\n`)

  window.dispatchEvent(new CustomEvent('research-workspace-organized', { detail: { modulePath: lessonFolder } }))
  return file
}
export async function getResearchNote(lesson: ResearchLesson) {
  return invoke<NoteDocument>('get_or_create_problem_note', { platform: 'research', problemId: lesson.id, title: lesson.name })
}
export function planMarkdown(plan: TrainingPlan) {
  return `# ${plan.title}\n\n## 数据\n${plan.dataset}\n\n## 观察指标\n${plan.metric}\n\n## 预算\n${plan.budget}\n\n${plan.stages.map((stage, index) => `## ${index + 1}. ${stage.title}\n${stage.goal}\n\n${stage.tasks.map(task => `- [ ] ${task}`).join('\n')}\n\n观察与复盘：${stage.check}`).join('\n\n')}\n\n> AI 生成的项目计划；实际运行与结果由用户核查。\n`
}
