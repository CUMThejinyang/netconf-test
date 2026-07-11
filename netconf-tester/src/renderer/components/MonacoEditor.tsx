/**
 * MonacoEditor —— 本地打包,用 Vite ?worker 处理 web worker
 *
 * 这是 Vite + Monaco Editor 的官方推荐集成方式:
 * 1. import * as monaco 引入本地包
 * 2. 用 self.MonacoEnvironment.getWorker 配置 worker
 * 3. @monaco-editor/react 的 loader 指向本地 monaco
 */

import { useEffect, useRef } from 'react'
import Editor from '@monaco-editor/react'
import type { OnMount } from '@monaco-editor/react'
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'
// Vite 用 ?worker 后缀把模块编译成 web worker
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'

// 配置 Monaco 的 worker 加载器(只配置一次)
;(self as any).MonacoEnvironment = {
  getWorker() {
    return new editorWorker()
  }
}

// 让 @monaco-editor/react 使用本地打包的 monaco
loader.config({ monaco })

// 注册自定义暗色主题(模块加载时立即注册,colorize 也能用到)
monaco.editor.defineTheme('netconf-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'tag', foreground: '569cd6' },
    { token: 'attribute.name', foreground: '9cdcfe' },
    { token: 'attribute.value', foreground: 'ce9178' },
    { token: 'comment', foreground: '6a9955' },
    { token: 'delimiter', foreground: '808080' }
  ],
  colors: {
    'editor.background': '#1e1e1e00',
    'editor.foreground': '#d4d4d4',
    'editorLineNumber.foreground': '#858585',
    'editorLineNumber.activeForeground': '#c6c6c6',
    'editor.selectionBackground': '#264f7855',
    'editor.lineHighlightBackground': '#ffffff08',
    'editorCursor.foreground': '#00b96b'
  }
})
// 设为全局默认主题,colorize 会使用它
monaco.editor.setTheme('netconf-dark')

interface MonacoEditorProps {
  value: string
  language?: string
  readOnly?: boolean
  onChange?: (value: string) => void
  height?: string | number
  autoFormat?: boolean
}

/** 简单 XML 格式化 */
export function formatXml(xml: string): string {
  if (!xml) return ''
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) return xml

    const PADDING = '  '
    const reg = /(>)(<)(\/*)/g
    let formatted = ''
    let pad = 0
    const lines = xml.replace(reg, '$1\n$2$3').split('\n')

    lines.forEach((line) => {
      let indent = 0
      if (line.match(/^.+<\/\w[^>]*>$/)) {
        indent = 0
      } else if (line.match(/^<\/\w/) && pad > 0) {
        pad -= 1
      } else if (line.match(/^<\w[^>]*[^/]>.*$/)) {
        indent = 1
      } else {
        indent = 0
      }
      formatted += PADDING.repeat(pad) + line.trim() + '\n'
      pad += indent
    })
    return formatted.trim()
  } catch {
    return xml
  }
}

let themeRegistered = false

export default function MonacoEditor({
  value,
  language = 'xml',
  readOnly = false,
  onChange,
  height = '100%',
  autoFormat = false
}: MonacoEditorProps) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  // autoFormat 为 true 就格式化(无论是否只读)
  const formattedValue = autoFormat ? formatXml(value) : value

  const handleMount: OnMount = (editor, monacoApi) => {
    editorRef.current = editor
    // 主题已在模块顶层注册,这里只设置
    if (!themeRegistered) {
      monacoApi.editor.setTheme('netconf-dark')
      themeRegistered = true
    } else {
      monacoApi.editor.setTheme('netconf-dark')
    }
  }

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    const current = editor.getValue()
    if (current !== formattedValue) {
      // 只读模式下 executeEdits 会被拦截,直接操作 model
      const model = editor.getModel()
      if (model) {
        model.setValue(formattedValue)
      } else {
        editor.setValue(formattedValue)
      }
    }
  }, [formattedValue])

  return (
    <Editor
      height={height}
      language={language}
      value={formattedValue}
      onMount={handleMount}
      theme="netconf-dark"
      loading={<div style={{ color: '#888', fontSize: 12 }}>加载编辑器…</div>}
      onChange={(v) => onChange?.(v ?? '')}
      options={{
        readOnly,
        minimap: { enabled: false },
        fontSize: 13,
        fontFamily: "'Fira Code', 'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
        fontLigatures: true,
        lineNumbers: 'on',
        folding: true,
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        padding: { top: 12, bottom: 12 },
        smoothScrolling: true,
        cursorBlinking: 'smooth',
        cursorSmoothCaretAnimation: 'on',
        renderLineHighlight: 'all',
        scrollbar: {
          verticalScrollbarSize: 8,
          horizontalScrollbarSize: 8,
          useShadows: false
        },
        overviewRulerLanes: 0,
        guides: { indentation: false },
        lineDecorationsWidth: 8,
        lineNumbersMinChars: 3,
        contextmenu: !readOnly,
        automaticLayout: true
      }}
    />
  )
}
