import * as monaco from 'monaco-editor'
import { loader } from '@guolao/vue-monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker.js?worker'
import CssWorker from 'monaco-editor/language/css/css.worker.js?worker'
import HtmlWorker from 'monaco-editor/language/html/html.worker.js?worker'
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker.js?worker'
import { PYTHON_BLOCK_HEADER } from './utils/pythonEditor'

let pythonConfigured=false
function configurePythonIndentation(){
  if(pythonConfigured)return
  pythonConfigured=true
  const install=()=>monaco.languages.setLanguageConfiguration('python',{
    onEnterRules:[{beforeText:PYTHON_BLOCK_HEADER,action:{indentAction:monaco.languages.IndentAction.Indent}}],
  })
  install()
  // Built-in grammar loads lazily and installs its own configuration. Apply our
  // rule after that same load so trailing comments remain supported.
  monaco.languages.onLanguageEncountered('python',async()=>{
    // @ts-expect-error Monaco ships this grammar module without TypeScript declarations.
    await import('monaco-editor/languages/definitions/python/python.js')
    // Let the built-in loader's chained promise finish installing its defaults.
    await new Promise<void>(resolve=>setTimeout(resolve,0))
    install()
  })
}

export function configureMonaco() {
  ;(self as any).MonacoEnvironment = {
    getWorker(_: string, label: string) {
      if (label === 'json') return new JsonWorker()
      if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker()
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker()
      if (label === 'typescript' || label === 'javascript') return new TypeScriptWorker()
      return new EditorWorker()
    },
  }
  loader.config({ monaco })
  configurePythonIndentation()
}

export { monaco }
