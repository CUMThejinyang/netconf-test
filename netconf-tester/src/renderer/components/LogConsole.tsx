import { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import { DeleteOutlined, ArrowRightOutlined, ArrowLeftOutlined, UnorderedListOutlined } from '@ant-design/icons'
import * as monaco from 'monaco-editor'
import { formatXml } from './MonacoEditor'

interface LogConsoleProps {
  logs: Array<{ id: number; timestamp: number; direction: 'send' | 'recv'; message: string }>
  onClear: () => void
}

const Panel = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`

const Toolbar = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  border-bottom: 0.5px solid var(--color-border);
  background-color: var(--color-background-soft);
`

const PanelTitle = styled.div`
  font-size: 13px;
  color: var(--color-text-1);
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  .anticon { font-size: 14px; color: var(--color-text-2); }
`

const LogCount = styled.span`
  font-size: 11px;
  color: var(--color-text-3);
  font-family: var(--code-font-family);
`

const FormatToggle = styled.div`
  display: inline-flex;
  background-color: var(--color-background);
  border: 0.5px solid var(--color-border);
  border-radius: 7px;
  padding: 2px;
  gap: 2px;
`

const ToggleBtn = styled.button<{ $active: boolean }>`
  background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'transparent')};
  color: ${(p) => (p.$active ? 'var(--color-primary)' : 'var(--color-text-2)')};
  border: none;
  border-radius: 5px;
  padding: 4px 10px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;
  &:hover { color: var(--color-text-1); }
`

const Body = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`

const LogEntry = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
  border-radius: 10px;
  background-color: var(--color-background-soft);
  border-left: 3px solid
    ${(p: any) => (p.$dir === 'send' ? 'var(--color-primary)' : 'var(--color-link)')};
  transition: background-color 0.15s;
  &:hover { background-color: var(--color-hover); }
`

const EntryHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--color-text-3);
`

const Direction = styled.span<{ $dir: string }>`
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: ${(p) => (p.$dir === 'send' ? 'var(--color-primary)' : 'var(--color-link)')};
  font-family: var(--code-font-family);
  font-size: 10px;
  .anticon { font-size: 10px; }
`

const Timestamp = styled.span`
  font-family: var(--code-font-family);
`

/**
 * 高亮代码块容器
 * 用 colorize 生成的 HTML 是带 token span 的,这里用 .monaco-editor 字体
 */
const CodeBlock = styled.div`
  background-color: var(--color-code-background);
  border-radius: 6px;
  padding: 8px 12px;
  overflow-x: auto;
  font-family: var(--code-font-family);
  font-size: 11.5px;
  line-height: 1.6;
  max-height: 300px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
  /* colorize 输出的 span 继承颜色 */
  span { font-family: inherit; }
`

const EmptyState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--color-text-3);
  font-size: 13px;
`

const IconButton = styled.button`
  background: transparent;
  border: 0.5px solid var(--color-border);
  border-radius: 6px;
  padding: 5px 12px;
  font-size: 12px;
  color: var(--color-text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  &:hover { background-color: var(--color-hover); }
`

/** 单条日志:用 monaco colorize 渲染高亮 HTML */
function HighlightedLog({ message, pretty }: { message: string; pretty: boolean }) {
  const [html, setHtml] = useState<string>('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    const content = pretty ? formatXml(message) : message
    // 用 monaco 的 colorize 做语法高亮(轻量,不创建编辑器实例)
    monaco.editor.colorize(content, 'xml', {}).then((highlighted) => {
      if (!cancelled) setHtml(highlighted)
    })
    return () => { cancelled = true }
  }, [message, pretty])

  return (
    <CodeBlock
      ref={ref}
      className="selectable"
      // colorize 输出的是带 <span class="token"> 的安全 HTML
      dangerouslySetInnerHTML={{ __html: html || '' }}
    />
  )
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleTimeString('zh-CN', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0')
}

export default function LogConsole({ logs, onClear }: LogConsoleProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const [pretty, setPretty] = useState(true)

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [logs])

  return (
    <Panel>
      <Toolbar>
        <PanelTitle><UnorderedListOutlined /> 协议日志</PanelTitle>
        <FormatToggle>
          <ToggleBtn $active={pretty} onClick={() => setPretty(true)}>格式化</ToggleBtn>
          <ToggleBtn $active={!pretty} onClick={() => setPretty(false)}>原始</ToggleBtn>
        </FormatToggle>
        <LogCount>{logs.length} 条</LogCount>
        <IconButton onClick={onClear}><DeleteOutlined /> 清空</IconButton>
      </Toolbar>
      <Body ref={bodyRef}>
        {logs.length === 0 ? (
          <EmptyState>
            <UnorderedListOutlined style={{ fontSize: 42, opacity: 0.3 }} />
            <div>暂无日志</div>
            <div style={{ fontSize: 12 }}>所有 NETCONF 报文(发送 / 接收)会按时间序显示</div>
          </EmptyState>
        ) : (
          logs.map((log) => (
            <LogEntry key={log.id} $dir={log.direction}>
              <EntryHeader>
                <Direction $dir={log.direction}>
                  {log.direction === 'send' ? <ArrowRightOutlined /> : <ArrowLeftOutlined />}
                  {log.direction === 'send' ? 'SEND' : 'RECV'}
                </Direction>
                <Timestamp>{formatTime(log.timestamp)}</Timestamp>
                <span style={{ marginLeft: 'auto' }}>{log.message.length} bytes</span>
              </EntryHeader>
              <HighlightedLog message={log.message} pretty={pretty} />
            </LogEntry>
          ))
        )}
      </Body>
    </Panel>
  )
}
