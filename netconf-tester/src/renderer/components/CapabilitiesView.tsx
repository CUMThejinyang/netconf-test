import { useState } from 'react'
import styled from 'styled-components'
import { CodeOutlined, ThunderboltOutlined, LinkOutlined } from '@ant-design/icons'

interface CapabilitiesViewProps {
  hello: { sessionId: number; capabilities: string[] } | null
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

const SearchInput = styled.input`
  width: 280px;
  padding: 6px 12px;
  font-size: 12px;
`

const Body = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
`

const CapRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background-color: var(--color-background-soft);
  border: 0.5px solid var(--color-border-soft);
  transition: all 0.15s ease;
  &:hover {
    background-color: var(--color-hover);
    transform: translateX(2px);
  }
`

const CapIcon = styled.div`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-background-mute);
  flex-shrink: 0;
  .anticon { font-size: 14px; }
`

const CapText = styled.code`
  flex: 1;
  font-family: var(--code-font-family);
  font-size: 12px;
  color: var(--color-text-1);
  word-break: break-all;
`

const CapType = styled.span<{ $type: string }>`
  font-size: 10px;
  padding: 3px 9px;
  border-radius: 5px;
  font-weight: 500;
  background-color: ${(p) =>
    p.$type === 'capability' ? 'var(--color-primary-mute)' :
    p.$type === 'ns' ? 'rgba(51, 140, 255, 0.15)' : 'var(--color-background-mute)'};
  color: ${(p) =>
    p.$type === 'capability' ? 'var(--color-primary)' :
    p.$type === 'ns' ? 'var(--color-link)' : 'var(--color-text-2)'};
  white-space: nowrap;
  font-family: var(--code-font-family);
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

function classifyCap(cap: string): 'capability' | 'ns' | 'urn' {
  if (cap.includes(':capability:')) return 'capability'
  if (cap.includes(':ns:')) return 'ns'
  return 'urn'
}

function shortName(cap: string): string {
  const parts = cap.split(':')
  return parts.slice(-2).join(':')
}

export default function CapabilitiesView({ hello }: CapabilitiesViewProps) {
  const [search, setSearch] = useState('')

  if (!hello) {
    return (
      <Panel>
        <Toolbar><PanelTitle><CodeOutlined /> 能力清单</PanelTitle></Toolbar>
        <EmptyState>
          <CodeOutlined style={{ fontSize: 42, opacity: 0.3 }} />
          <div>未连接</div>
          <div style={{ fontSize: 12 }}>连接服务器后,这里列出所有能力(URIs)</div>
        </EmptyState>
      </Panel>
    )
  }

  const filtered = hello.capabilities.filter((c) => (search ? c.toLowerCase().includes(search.toLowerCase()) : true))

  return (
    <Panel>
      <Toolbar>
        <PanelTitle><CodeOutlined /> 能力清单 · {hello.capabilities.length} 项</PanelTitle>
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 过滤能力..." />
      </Toolbar>
      <Body>
        {filtered.map((cap, i) => {
          const type = classifyCap(cap)
          return (
            <CapRow key={i}>
              <CapIcon>
                {type === 'capability' ? <ThunderboltOutlined style={{ color: 'var(--color-primary)' }} /> :
                 type === 'ns' ? <CodeOutlined style={{ color: 'var(--color-link)' }} /> :
                 <LinkOutlined style={{ color: 'var(--color-text-2)' }} />}
              </CapIcon>
              <CapText>{cap}</CapText>
              <CapType $type={type}>{shortName(cap)}</CapType>
            </CapRow>
          )
        })}
        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--color-text-3)', padding: 20, fontSize: 13 }}>
            没有匹配的能力
          </div>
        )}
      </Body>
    </Panel>
  )
}
