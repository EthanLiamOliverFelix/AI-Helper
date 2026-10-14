// Python uses spaces; one indentation level has the same width as a four-space Tab.
export const PYTHON_EDITOR_OPTIONS={autoIndent:'full' as const,tabSize:4,indentSize:4,insertSpaces:true,detectIndentation:false}
export const PYTHON_BLOCK_HEADER=/^\s*(?:(?:async\s+)?(?:def|for|with)|class|if|elif|else|while|try|finally|except|match|case)\b[^\n]*:\s*(?:#.*)?$/
