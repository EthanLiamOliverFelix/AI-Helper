import { describe, expect, it, vi } from 'vitest'
import { createGeneratedExerciseFiles, prepareResearchExample,createPracticeSetFiles,createCatalogExerciseFiles,saveTutorialAssets } from './researchFiles'
import { createPinia, setActivePinia } from 'pinia'
import { useLearningPlanStore } from '../stores/learningPlanStore'
import { RESEARCH_TUTORIALS } from '../data/researchTutorials'
import { TENSOR_LESSONS } from '../data/researchCurriculum'
import type { GeneratedExercise } from './researchGeneration'
vi.mock('../dataCenter',()=>({getDataCenterValue:(_key:string,fallback:unknown)=>fallback,saveDataCenterValue:vi.fn()}))
const calls = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: calls.invoke }))
describe('generated exercise files', () => {
  it('creates fixed coding tasks in the catalog chapter without copying references or changing existing examples',async()=>{
    vi.stubGlobal('window',{dispatchEvent:vi.fn()})
    calls.invoke.mockReset()
    calls.invoke.mockImplementation(async(name:string,args:any)=>{
      if(name==='workspace_root_path')return 'F:/study'
      if(name==='list_workspace_entries')return []
      if(name==='create_workspace_folder'||name==='create_workspace_text')return args.parentPath+'/'+args.name
      if(name==='create_workspace_file')return {path:args.parentPath+'/'+args.name}
    })
    try{
      const task={id:'foundation:mvp:1:PY-C01',lessonId:'C01-g01-01',title:'筛选记录',statement:'保留非负记录',starter:'def summary():\n    raise NotImplementedError',tests:'assert True'} as GeneratedExercise
      const file=await createCatalogExerciseFiles(task)
      expect(file.path).toContain('/推荐计划/C01 Python 编程基础/C01-chapter-01')
      expect(calls.invoke).toHaveBeenCalledWith('save_workspace_file',{path:file.path,code:task.starter})
      expect(calls.invoke).toHaveBeenCalledWith('save_workspace_text',expect.objectContaining({text:task.tests,expected:''}))
      expect(calls.invoke).not.toHaveBeenCalledWith('prepare_learning_exercise',expect.anything())
    }finally{vi.unstubAllGlobals();calls.invoke.mockReset()}
  })
  it('groups packaged binary samples by module and chapter, reuses files and preserves edited copies',async()=>{
    vi.stubGlobal('window',{dispatchEvent:vi.fn()})
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,arrayBuffer:async()=>new Uint8Array([66,77,0,1]).buffer})))
    const directories=new Map<string,{path:string;name:string;isDirectory:boolean}[]>()
    calls.invoke.mockImplementation(async(name:string,args:any)=>{
      if(name==='workspace_root_path')return 'F:/study'
      if(name==='list_workspace_entries')return directories.get(args.rootPath)??[]
      if(name==='create_workspace_folder'||name==='create_tutorial_asset'){
        const path=args.parentPath+'/'+args.name
        const siblings=directories.get(args.parentPath)??[]
        siblings.push({path,name:args.name,isDirectory:name==='create_workspace_folder'})
        directories.set(args.parentPath,siblings)
        return path
      }
    })
    try{
      const folder=await saveTutorialAssets({id:'C00-chapter-01',assets:[{name:'图片样例.bmp',url:'/tutorial-assets/image.bmp'}]})
      expect(folder).toContain('/教程样例/C00 ')
      expect(folder).toContain('/C00-chapter-01 ')
      expect(calls.invoke).toHaveBeenCalledWith('create_tutorial_asset',{parentPath:folder,name:'图片样例.bmp',bytes:[66,77,0,1]})
      const second=await saveTutorialAssets({id:'C00-chapter-01',assets:[{name:'图片样例.bmp',url:'/tutorial-assets/image.bmp'}]})
      expect(second).toBe(folder)
      expect(calls.invoke.mock.calls.filter(([name])=>name==='create_tutorial_asset')).toHaveLength(1)
    }finally{vi.unstubAllGlobals();calls.invoke.mockReset()}
  })
  it('archives only old generated sample directories and reports their new paths',async()=>{
    vi.stubGlobal('window',{dispatchEvent:vi.fn()})
    calls.invoke.mockReset()
    const old={path:'F:/study/教程样例-C01-chapter-05-muw2kyzd-a67f2f5d',name:'教程样例-C01-chapter-05-muw2kyzd-a67f2f5d',isDirectory:true}
    const moved=vi.fn(async()=>{})
    calls.invoke.mockImplementation(async(name:string,args:any)=>{
      if(name==='workspace_root_path')return 'F:/study'
      if(name==='list_workspace_entries')return args.rootPath==='F:/study'?[old,{path:'F:/study/教程样例-我的实验',name:'教程样例-我的实验',isDirectory:true}]:[]
      if(name==='create_workspace_folder')return args.parentPath+'/'+args.name
      if(name==='paste_workspace_entry')return args.destinationPath+'/'+old.name
    })
    try{
      await saveTutorialAssets({id:'C01-chapter-05',assets:[]},moved)
      expect(calls.invoke.mock.calls.filter(([name])=>name==='paste_workspace_entry')).toHaveLength(1)
      expect(calls.invoke).toHaveBeenCalledWith('paste_workspace_entry',{sourcePath:old.path,destinationPath:'F:/study/教程样例/历史副本',cut:true})
      expect(moved).toHaveBeenCalledWith(old.path,'F:/study/教程样例/历史副本/'+old.name)
    }finally{vi.unstubAllGlobals();calls.invoke.mockReset()}
  })
  it('places supplement files under the owning plan workspace and writes a separate checker',async()=>{
    setActivePinia(createPinia());vi.stubGlobal('window',{dispatchEvent:vi.fn()})
    const plans=useLearningPlanStore()
    plans.plans.push({id:'user-plan:test',name:'我的计划',workspacePath:'F:/study/我的计划',requirement:'',prompt:'',tree:[],modules:[]})
    calls.invoke.mockImplementation(async(name:string,args:any)=>{
      if(name==='list_workspace_entries')return []
      if(name==='create_workspace_folder'||name==='create_workspace_text')return args.parentPath+'/'+args.name
      if(name==='create_workspace_file')return {path:args.parentPath+'/'+args.name}
      return undefined
    })
    const set={id:'12345678-batch',planId:'user-plan:test',lessonId:'user-lesson:test',name:'矩阵加练',createdAt:0}
    const exercise={id:'87654321-question',lessonId:set.lessonId,practiceSetId:set.id,title:'矩阵相加',statement:'返回相加结果',starter:'def add(a,b):\n    pass',tests:'from solution import add\nassert add(1,2)==3',requirements:['返回相加结果'],hints:['使用加法'],acceptance:['返回和'],verification:'auto',tier:'function',mode:'fill',createdAt:0} as GeneratedExercise
    try{
      const file=await createPracticeSetFiles(set,exercise)
      expect(file.path).toContain('F:/study/我的计划/加练题单/矩阵加练-12345678/')
      expect(calls.invoke).not.toHaveBeenCalledWith('workspace_root_path')
      expect(calls.invoke).toHaveBeenCalledWith('create_workspace_text',expect.objectContaining({name:'check.py'}))
      expect(calls.invoke).toHaveBeenCalledWith('save_workspace_file',expect.objectContaining({code:exercise.starter}))
    }finally{vi.unstubAllGlobals();calls.invoke.mockReset()}
  })
  it('uses the same custom plan/module/point path for examples and generated exercises', async()=>{
    setActivePinia(createPinia())
    const plans=useLearningPlanStore(),lesson={...TENSOR_LESSONS[0],id:'user-lesson:12345678-test'}
    calls.invoke.mockResolvedValue('F:/study/我的计划')
    await plans.addPlan({id:'user-plan:12345678-plan',name:'我的计划',requirement:'',prompt:'',tree:[],modules:[{id:'user-module:12345678-module',name:'我的模块',points:[{lesson,tutorial:RESEARCH_TUTORIALS['tensor-create'],tier:'function',requirement:'',prompt:''}]}]})
    calls.invoke.mockReset();calls.invoke.mockResolvedValue({path:'F:/custom/教程例题/solution.py'})
    await prepareResearchExample(lesson)
    expect(calls.invoke).toHaveBeenCalledWith('prepare_learning_exercise',expect.objectContaining({lessonId:lesson.id,workspacePath:'F:/study/我的计划',directorySegments:['自建学习计划','我的计划-12345678','我的模块-12345678','Tensor 创建与类型-12345678']}))
  })
  it('creates a separate blank solution and tests in the selected knowledge folder, never overwriting the default', async () => {
    vi.stubGlobal('window', { dispatchEvent: vi.fn() })
    calls.invoke.mockImplementation(async (command, args) => {
      if (command === 'prepare_learning_exercise') return { path: 'F:/study/Tensor/01/教程例题/solution.py' }
      if (command === 'list_workspace_entries') return []
      if (command === 'create_workspace_folder') return 'F:/study/Tensor/01/exercise'
      if (command === 'create_workspace_file') return { path: 'F:/study/Tensor/01/exercise/solution.py' }
      if (command === 'create_workspace_text') return `${args.parentPath}/${args.name}`
    })
    await createGeneratedExerciseFiles(TENSOR_LESSONS[0], { id: 'unique-id', title: '创建张量', mode: 'blank', starter: '', statement: '任务', requirements: ['约束'], hints: ['提示'], tests: 'from solution import make_tensor\nassert make_tensor().shape == (2, 3)' } as GeneratedExercise)
    expect(calls.invoke).toHaveBeenCalledWith('create_workspace_folder', expect.objectContaining({ parentPath: 'F:/study/Tensor/01' }))
    expect(calls.invoke).toHaveBeenCalledWith('save_workspace_file', { path: 'F:/study/Tensor/01/exercise/solution.py', code: '' })
    expect(calls.invoke).toHaveBeenCalledWith('save_workspace_text', expect.objectContaining({ path: 'F:/study/Tensor/01/exercise/check.py', expected: '' }))
    expect(calls.invoke.mock.calls.filter(([name]) => name === 'save_workspace_file').every(([, args]) => !args.path.endsWith('tensor_create.py'))).toBe(true)
    vi.unstubAllGlobals()
  })
  it('reopens existing solution code and fills missing support files without overwriting any user files', async () => {
    vi.stubGlobal('window', { dispatchEvent: vi.fn() })
    calls.invoke.mockReset()
    const items = new Map<string, { path: string; name: string; isDirectory: boolean }[]>()
    const folder = 'F:/study/Tensor/01/实验-创建张量-stable-id'
    items.set('F:/study/Tensor/01', [{ path: folder, name: '实验-创建张量-stable-id', isDirectory: true }])
    items.set(folder, [{ path: `${folder}/solution.py`, name: 'solution.py', isDirectory: false }])
    calls.invoke.mockImplementation(async (command, args) => {
      if (command === 'prepare_learning_exercise') return { path: 'F:/study/Tensor/01/教程例题/solution.py' }
      if (command === 'list_workspace_entries') return items.get(args.rootPath) ?? []
      if (command === 'get_workspace_draft_info') return { path: args.path }
      if (command === 'create_workspace_text') {
        const path = `${args.parentPath}/${args.name}`
        items.get(folder)!.push({ path, name: args.name, isDirectory: false })
        return path
      }
    })
    const task: GeneratedExercise = { id: 'stable-id', lessonId: 'tensor-create', createdAt: 0, title: '创建张量', mode: 'blank', starter: '新模板', statement: '任务', requirements: [], hints: [], tests: 'assert True' }
    try {
      expect((await createGeneratedExerciseFiles(TENSOR_LESSONS[0], task)).path).toBe(`${folder}/solution.py`)
      expect(calls.invoke).not.toHaveBeenCalledWith('create_workspace_folder', expect.anything())
      expect(calls.invoke).not.toHaveBeenCalledWith('save_workspace_file', expect.anything())
      expect(calls.invoke).toHaveBeenCalledWith('save_workspace_text', expect.objectContaining({ path: `${folder}/check.py`, text: 'assert True' }))
      calls.invoke.mockClear()
      await createGeneratedExerciseFiles(TENSOR_LESSONS[0], task)
      expect(calls.invoke).not.toHaveBeenCalledWith('create_workspace_text', expect.anything())
      expect(calls.invoke).not.toHaveBeenCalledWith('save_workspace_text', expect.anything())
    } finally { vi.unstubAllGlobals(); calls.invoke.mockReset() }
  })
  it('reports a file occupying the exercise directory instead of overwriting it', async () => {
    calls.invoke.mockReset().mockImplementation(async command => {
      if (command === 'prepare_learning_exercise') return { path: 'F:/study/point/教程例题/solution.py' }
      if (command === 'list_workspace_entries') return [{ path: 'F:/study/point/实验-任务-id', name: '实验-任务-id', isDirectory: false }]
    })
    await expect(createGeneratedExerciseFiles(TENSOR_LESSONS[0], { id: 'id', title: '任务' } as GeneratedExercise)).rejects.toThrow('同名文件占用了练习目录')
    expect(calls.invoke).not.toHaveBeenCalledWith('create_workspace_file', expect.anything())
  })
})
