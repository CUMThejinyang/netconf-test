import { useState, useEffect } from 'react'
import styled from 'styled-components'
import {
  SendOutlined,
  CopyOutlined,
  CheckOutlined,
  FileSearchOutlined,
  LockOutlined,
  UnlockOutlined,
  EditOutlined,
  CodeOutlined,
  ThunderboltOutlined,
  SearchOutlined,
  LoadingOutlined,
  CloseCircleOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  GlobalOutlined,
  FormatPainterOutlined,
  ProfileOutlined,
  SaveOutlined,
  DeleteOutlined,
  StarOutlined
} from '@ant-design/icons'
import MonacoEditor from './MonacoEditor'

/** 一次 RPC 交互的完整记录(请求+响应对) */
export interface RpcHistoryItem {
  id: number
  preset: string
  presetLabel: string
  timestamp: number
  status: 'pending' | 'success' | 'error'
  /** 编辑器里写的内部内容(不含 <rpc> 外壳) */
  requestInner: string
  /** 实际发送的完整 RPC(含 <rpc message-id="n"> 外壳) */
  requestFull: string
  responseXml: string
  error?: string
  elapsedMs?: number
}

interface RpcPanelProps {
  loading: boolean
  onSend: (
    rpc: string,
    timeout?: number,
    meta?: { preset: string; presetLabel: string }
  ) => Promise<{ request: string; response: string }>
  loadHistory: (host: string, port: number) => Promise<Array<Record<string, unknown>>>
  connected: boolean
  connectHost: string
  connectPort: number
}

const Panel = styled.div`
  flex: 1;
  display: flex;
  overflow: hidden;
`

/* ===== 左侧:预设 + 历史 ===== */
const LeftColumn = styled.div`
  width: 260px;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  border-right: 0.5px solid var(--color-border);
  background-color: var(--color-background-soft);
  overflow: hidden;
`

/* 预设区:固定高度,不滚动 */
const PresetSection = styled.div`
  flex-shrink: 0;
  padding: 12px 12px 8px;
  border-bottom: 0.5px solid var(--color-border);
`

/* 模板/历史区:各占 1/3,内部可滚动 */
const ScrollSection = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-bottom: 0.5px solid var(--color-border);
`

const LeftHeader = styled.div`
  padding: 10px 14px 6px;
  font-size: 11px;
  color: var(--color-text-3);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`

const PresetGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 0 12px 12px;
`

const PresetBtn = styled.button<{ $active: boolean }>`
  background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'var(--color-background)')};
  color: ${(p) => (p.$active ? 'var(--color-primary)' : 'var(--color-text-2)')};
  border: 0.5px solid ${(p) => (p.$active ? 'var(--color-primary-soft)' : 'var(--color-border)')};
  border-radius: 8px;
  padding: 10px 8px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  &:hover {
    background-color: var(--color-hover);
    color: var(--color-text-1);
  }
  .anticon { font-size: 16px; }
`

const PresetLabel = styled.span`font-size: 11px;`

const HistoryList = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 0;
`

/* 区块内搜索框 */
const SearchBox = styled.input`
  margin: 0 10px 6px;
  padding: 4px 8px !important;
  font-size: 11px !important;
  border-radius: 6px !important;
`

const HistoryItem = styled.button<{ $active: boolean; $status: string }>`
  background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'transparent')};
  border: 0.5px solid ${(p) => (p.$active ? 'var(--color-primary-soft)' : 'transparent')};
  border-radius: 8px;
  padding: 8px 10px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  flex-direction: column;
  gap: 3px;
  text-align: left;
  &:hover {
    background-color: var(--color-hover);
  }
`

const HistoryTop = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-1);
  font-weight: 500;
`

const StatusDot = styled.span<{ $status: string }>`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: ${(p) =>
    p.$status === 'success' ? 'var(--color-status-success)' :
    p.$status === 'error' ? 'var(--color-status-error)' :
    'var(--color-status-warning)'};
`

const HistoryMeta = styled.div`
  font-size: 10px;
  color: var(--color-text-3);
  font-family: var(--code-font-family);
  display: flex;
  gap: 8px;
`

const HistoryEmpty = styled.div`
  padding: 20px 12px;
  text-align: center;
  color: var(--color-text-3);
  font-size: 12px;
`

/* ===== 右侧:请求编辑器(上) + 响应(下) ===== */
const RightColumn = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`

const SplitPane = styled.div<{ $flex: number }>`
  flex: ${(p) => p.$flex};
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 100px;
`

const PaneHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 0.5px solid var(--color-border);
  background-color: var(--color-background-soft);
  flex-shrink: 0;
`

const PaneTitle = styled.div`
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-1);
  display: flex;
  align-items: center;
  gap: 6px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  .anticon { font-size: 14px; color: var(--color-text-2); }
`

const PaneSpacer = styled.div`flex: 1;`

const PaneMeta = styled.span`
  font-size: 11px;
  color: var(--color-text-3);
  font-family: var(--code-font-family);
`

const Divider = styled.div`
  height: 1px;
  background: var(--color-border);
  flex-shrink: 0;
`

const EditorWrap = styled.div`
  flex: 1;
  overflow: hidden;
  position: relative;
`

const BottomBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-top: 0.5px solid var(--color-border);
  background-color: var(--color-background-soft);
  flex-shrink: 0;
`

const Hint = styled.span`
  font-size: 11px;
  color: var(--color-text-3);
`

const IconButton = styled.button`
  background: transparent;
  border: 0.5px solid var(--color-border);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 11px;
  color: var(--color-text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s ease;
  &:hover {
    background-color: var(--color-hover);
    color: var(--color-text-1);
  }
  .anticon { font-size: 13px; }
`

/* ===== 视图切换按钮组(分段控件) ===== */
const ViewToggle = styled.div`
  display: inline-flex;
  background-color: var(--color-background);
  border: 0.5px solid var(--color-border);
  border-radius: 7px;
  padding: 2px;
  gap: 2px;
`

const ToggleButton = styled.button<{ $active: boolean }>`
  background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'transparent')};
  color: ${(p) => (p.$active ? 'var(--color-primary)' : 'var(--color-text-2)')};
  border: none;
  border-radius: 5px;
  padding: 4px 9px;
  font-size: 11px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s ease;
  &:hover:not(:disabled) {
    color: var(--color-text-1);
  }
  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .anticon { font-size: 12px; }
`

/* ===== 模板列表项 ===== */
const TemplateItem = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 0.5px solid ${(p) => (p.$active ? 'var(--color-primary-soft)' : 'transparent')};
  background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'transparent')};
  color: ${(p) => (p.$active ? 'var(--color-primary)' : 'var(--color-text-2)')};
  cursor: pointer;
  transition: all 0.15s ease;
  font-size: 12px;
  text-align: left;
  width: 100%;
  &:hover {
    background-color: ${(p) => (p.$active ? 'var(--color-primary-mute)' : 'var(--color-hover)')};
    color: var(--color-text-1);
  }
`

const DeleteIcon = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  color: var(--color-text-3);
  cursor: pointer;
  transition: all 0.15s ease;
  .anticon { font-size: 11px; }
  &:hover {
    color: var(--color-error);
    background-color: rgba(255, 77, 80, 0.1);
  }
`

const RenameIcon = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  color: var(--color-text-3);
  cursor: pointer;
  transition: all 0.15s ease;
  .anticon { font-size: 11px; }
  &:hover {
    color: var(--color-primary);
    background-color: var(--color-primary-mute);
  }
`

/* ===== 保存模板浮条 ===== */
const SaveTemplateBar = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background-color: var(--color-background-soft);
  border-bottom: 0.5px solid var(--color-border);
  animation: fade-in 0.2s ease both;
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

const EmptyIcon = styled.div`
  font-size: 42px;
  opacity: 0.3;
  .anticon { font-size: 42px; }
`

const ErrorBanner = styled.div`
  margin: 8px 16px 0;
  background-color: rgba(255, 77, 80, 0.08);
  border: 0.5px solid rgba(255, 77, 80, 0.3);
  border-radius: 8px;
  padding: 10px 14px;
  color: var(--color-error);
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
`

// ============ RPC 模板 ============
const PRESETS: { key: string; label: string; icon: React.ReactNode; xml: string }[] = [
  { key: 'get-config', label: 'Get Config', icon: <FileSearchOutlined />, xml: `<get-config>\n  <source>\n    <running/>\n  </source>\n</get-config>` },
  { key: 'get', label: 'Get', icon: <SearchOutlined />, xml: `<get/>` },
  { key: 'get-schema', label: 'Get Schema', icon: <CodeOutlined />, xml: `<get-schema xmlns="urn:ietf:params:xml:ns:yang:ietf-netconf-monitoring">\n  <identifier>ietf-interfaces</identifier>\n</get-schema>` },
  { key: 'lock', label: 'Lock', icon: <LockOutlined />, xml: `<lock>\n  <target>\n    <running/>\n  </target>\n</lock>` },
  { key: 'unlock', label: 'Unlock', icon: <UnlockOutlined />, xml: `<unlock>\n  <target>\n    <running/>\n  </target>\n</unlock>` },
  { key: 'edit-config', label: 'Edit Config', icon: <EditOutlined />, xml: `<edit-config>\n  <target>\n    <running/>\n  </target>\n  <default-operation>merge</default-operation>\n  <config>\n  </config>\n</edit-config>` },
  { key: 'custom', label: '自定义', icon: <ThunderboltOutlined />, xml: `<!-- 自定义 RPC 内容 -->\n<get/>` }
]

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false })
}

export default function RpcPanel({
  loading,
  onSend,
  loadHistory,
  connected,
  connectHost,
  connectPort
}: RpcPanelProps) {
  const [activePreset, setActivePreset] = useState('get-config')
  const [editorContent, setEditorContent] = useState(PRESETS[0].xml)
  const [history, setHistory] = useState<RpcHistoryItem[]>([])
  const [historyIdRef, setHistoryIdRef] = useState(0)
  const [activeHistoryId, setActiveHistoryId] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [requestView, setRequestView] = useState<'inner' | 'full'>('inner')
  const [responseFormat, setResponseFormat] = useState<'pretty' | 'raw'>('pretty')

  // 自定义模板
  const [templates, setTemplates] = useState<Array<{ id: number; name: string; xml: string }>>([])
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [newTemplateName, setNewTemplateName] = useState('')
  // 搜索
  const [templateSearch, setTemplateSearch] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  // 重命名
  const [renamingId, setRenamingId] = useState<number | null>(null)
  const [renameValue, setRenameValue] = useState('')
  // 当前选中的模板 id(高亮)
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null)
  // 当前选中的模板名(用于发送时作为预设名)
  const [activeTemplateName, setActiveTemplateName] = useState<string | null>(null)

  // 加载模板列表
  const refreshTemplates = async () => {
    try {
      const list = await window.netconf.listTemplates()
      setTemplates(list)
    } catch { /* ignore */ }
  }

  // 组件挂载时加载模板
  useEffect(() => {
    refreshTemplates()
  }, [])

  // 存为模板
  const handleSaveTemplate = async () => {
    const name = newTemplateName.trim()
    if (!name || !editorContent.trim()) return
    await window.netconf.saveTemplate(name, editorContent)
    setNewTemplateName('')
    setShowSaveDialog(false)
    refreshTemplates()
  }

  // 删除模板
  const handleDeleteTemplate = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    await window.netconf.deleteTemplate(id)
    if (activeTemplateId === id) {
      setActiveTemplateId(null)
      setActiveTemplateName(null)
    }
    refreshTemplates()
  }

  // 加载模板到编辑器(记录选中的模板)
  const handleLoadTemplate = (tpl: { id: number; name: string; xml: string }) => {
    setActivePreset('custom')
    setActiveTemplateId(tpl.id)
    setActiveTemplateName(tpl.name)
    setEditorContent(tpl.xml)
  }

  // 开始重命名
  const startRename = (id: number, currentName: string) => {
    setRenamingId(id)
    setRenameValue(currentName)
  }

  // 确认重命名
  const confirmRename = async () => {
    if (renamingId !== null && renameValue.trim()) {
      await window.netconf.renameTemplate(renamingId, renameValue.trim())
      setRenamingId(null)
      refreshTemplates()
    }
  }

  // 搜索过滤
  const filteredTemplates = templateSearch
    ? templates.filter((t) => t.name.toLowerCase().includes(templateSearch.toLowerCase()))
    : templates
  const filteredHistory = historySearch
    ? history.filter(
        (h) =>
          h.presetLabel.toLowerCase().includes(historySearch.toLowerCase()) ||
          h.requestInner.toLowerCase().includes(historySearch.toLowerCase())
      )
    : history

  // 连接成功后从 SQLite 加载历史(重连后不丢)
  useEffect(() => {
    if (connected && connectHost && connectPort) {
      loadHistory(connectHost, connectPort).then((records) => {
        if (records && records.length > 0) {
          // DB 里是 DESC(最新在前),转成 UI 需要的结构
          const items: RpcHistoryItem[] = records.map((r: any, idx: number) => ({
            id: r.id ?? idx + 1,
            preset: r.preset,
            presetLabel: r.preset_label,
            timestamp: r.timestamp,
            status: r.status,
            requestInner: r.request_inner,
            requestFull: r.request_full,
            responseXml: r.response_xml,
            error: r.error ?? undefined,
            elapsedMs: r.elapsed_ms ?? undefined
          }))
          setHistory(items)
          // 更新 id 计数器,避免新记录 id 冲突
          const maxId = Math.max(...items.map((i) => i.id), 0)
          setHistoryIdRef(maxId)
          // 默认选中第一条(最新)
          if (items.length > 0) setActiveHistoryId(items[0].id)
        }
      }).catch(() => { /* 忽略加载错误 */ })
    }
  }, [connected, connectHost, connectPort, loadHistory])

  // 当前选中的历史项(用于展示配对的请求+响应)
  const activeItem = history.find((h) => h.id === activeHistoryId) || null

  // 切换预设(清空模板选中)
  const selectPreset = (key: string) => {
    setActivePreset(key)
    setActiveTemplateId(null)
    setActiveTemplateName(null)
    const preset = PRESETS.find((p) => p.key === key)
    if (preset) setEditorContent(preset.xml)
  }

  const handleSend = async () => {
    const content = editorContent.trim()
    if (!content || loading) return

    // 如果是自定义预设且选了模板,用模板名;否则用预设标签
    const presetLabel =
      activePreset === 'custom' && activeTemplateName
        ? activeTemplateName
        : PRESETS.find((p) => p.key === activePreset)?.label || 'RPC'
    const newId = historyIdRef + 1
    setHistoryIdRef(newId)

    const item: RpcHistoryItem = {
      id: newId,
      preset: activePreset,
      presetLabel,
      timestamp: Date.now(),
      status: 'pending',
      requestInner: content,
      requestFull: content,
      responseXml: ''
    }
    setHistory((prev) => [item, ...prev])
    setActiveHistoryId(newId)

    const startTime = Date.now()
    try {
      const { request, response } = await onSend(content, 30000, {
        preset: activePreset,
        presetLabel
      })
      const elapsed = Date.now() - startTime
      setHistory((prev) =>
        prev.map((h) =>
          h.id === newId
            ? { ...h, status: 'success', requestFull: request, responseXml: response, elapsedMs: elapsed }
            : h
        )
      )
    } catch (e: any) {
      const elapsed = Date.now() - startTime
      setHistory((prev) =>
        prev.map((h) =>
          h.id === newId ? { ...h, status: 'error', error: e.message, elapsedMs: elapsed } : h
        )
      )
    }
  }

  const handleCopy = () => {
    if (activeItem?.responseXml) {
      navigator.clipboard.writeText(activeItem.responseXml)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  // 快捷键 Ctrl/Cmd + Enter 发送
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        handleSend()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  return (
    <Panel>
      {/* ===== 左栏:预设(固定) + 模板(1/3) + 历史(1/3) ===== */}
      <LeftColumn>
        {/* 预设区(固定高度) */}
        <PresetSection>
          <LeftHeader>RPC 预设</LeftHeader>
          <PresetGrid>
            {PRESETS.map((p) => (
              <PresetBtn key={p.key} $active={activePreset === p.key} onClick={() => selectPreset(p.key)}>
                {p.icon}
                <PresetLabel>{p.label}</PresetLabel>
              </PresetBtn>
            ))}
          </PresetGrid>
        </PresetSection>

        {/* 模板区(flex:1,可滚动) */}
        <ScrollSection>
          <LeftHeader>
            <StarOutlined style={{ fontSize: 12 }} /> 我的模板
            {templates.length > 0 && <span style={{ color: 'var(--color-text-2)', marginLeft: 'auto' }}>{templates.length}</span>}
          </LeftHeader>
          {templates.length > 0 && (
            <SearchBox
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              placeholder="🔍 搜索模板..."
            />
          )}
          <HistoryList>
            {templates.length === 0 ? (
              <HistoryEmpty style={{ padding: '12px' }}>暂无自定义模板</HistoryEmpty>
            ) : filteredTemplates.length === 0 ? (
              <HistoryEmpty style={{ padding: '12px' }}>无匹配模板</HistoryEmpty>
            ) : (
              filteredTemplates.map((tpl) => (
                <TemplateItem
                  key={tpl.id}
                  $active={activeTemplateId === tpl.id}
                  onClick={() => handleLoadTemplate(tpl)}
                >
                  {renamingId === tpl.id ? (
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={confirmRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') confirmRename()
                        if (e.key === 'Escape') setRenamingId(null)
                      }}
                      style={{ flex: 1, padding: '2px 6px', fontSize: 12 }}
                      autoFocus
                    />
                  ) : (
                    <span
                      style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      onDoubleClick={(e) => {
                        e.stopPropagation()
                        startRename(tpl.id, tpl.name)
                      }}
                    >
                      {tpl.name}
                    </span>
                  )}
                  {renamingId !== tpl.id && (
                    <>
                      <RenameIcon onClick={(e) => { e.stopPropagation(); startRename(tpl.id, tpl.name) }}>
                        <EditOutlined />
                      </RenameIcon>
                      <DeleteIcon onClick={(e) => handleDeleteTemplate(tpl.id, e)}>
                        <DeleteOutlined />
                      </DeleteIcon>
                    </>
                  )}
                </TemplateItem>
              ))
            )}
          </HistoryList>
        </ScrollSection>

        {/* 历史区(flex:1,可滚动) */}
        <ScrollSection style={{ borderBottom: 'none' }}>
          <LeftHeader>
            历史记录
            {history.length > 0 && <span style={{ color: 'var(--color-text-2)', marginLeft: 'auto' }}>{history.length}</span>}
          </LeftHeader>
          {history.length > 0 && (
            <SearchBox
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="🔍 搜索历史(名称/内容)..."
            />
          )}
          <HistoryList>
            {history.length === 0 ? (
              <HistoryEmpty>暂无 RPC 记录</HistoryEmpty>
            ) : filteredHistory.length === 0 ? (
              <HistoryEmpty>无匹配记录</HistoryEmpty>
            ) : (
              filteredHistory.map((h) => (
              <HistoryItem
                key={h.id}
                $active={activeHistoryId === h.id}
                $status={h.status}
                onClick={() => setActiveHistoryId(h.id)}
              >
                <HistoryTop>
                  <StatusDot $status={h.status} />
                  {h.presetLabel}
                  {h.status === 'pending' && <LoadingOutlined style={{ fontSize: 11, color: 'var(--color-status-warning)' }} />}
                  {h.status === 'error' && <CloseCircleOutlined style={{ fontSize: 11, color: 'var(--color-status-error)' }} />}
                </HistoryTop>
                <HistoryMeta>
                  <span>{formatTime(h.timestamp)}</span>
                  {h.elapsedMs != null && <span>{h.elapsedMs}ms</span>}
                  {h.responseXml && <span>{(h.responseXml.length / 1024).toFixed(1)}KB</span>}
                </HistoryMeta>
              </HistoryItem>
            ))
          )}
        </HistoryList>
        </ScrollSection>
      </LeftColumn>

      {/* ===== 右栏:请求(上) + 响应(下) ===== */}
      <RightColumn>
        {/* 请求编辑器 */}
        <SplitPane $flex={1}>
          <PaneHeader>
            <PaneTitle>
              <ArrowRightOutlined style={{ color: 'var(--color-primary)' }} />
              请求 · {PRESETS.find((p) => p.key === activePreset)?.label}
            </PaneTitle>
            <PaneSpacer />
            {/* 存为模板 */}
            <IconButton onClick={() => setShowSaveDialog(!showSaveDialog)} title="存为模板">
              <SaveOutlined /> 存为模板
            </IconButton>
            {/* 切换:编辑内部内容 / 查看完整 RPC(只读) */}
            <ViewToggle>
              <ToggleButton
                $active={requestView === 'inner'}
                onClick={() => setRequestView('inner')}
                title="编辑 <rpc> 内部内容"
              >
                <EditOutlined /> 编辑
              </ToggleButton>
              <ToggleButton
                $active={requestView === 'full'}
                onClick={() => setRequestView('full')}
                disabled={!activeItem?.requestFull}
                title="查看完整 <rpc> 报文(含 message-id)"
              >
                <ProfileOutlined /> 完整 RPC
              </ToggleButton>
            </ViewToggle>
            {requestView === 'inner' && (
              <PaneMeta>自动包装为 &lt;rpc message-id&gt;</PaneMeta>
            )}
          </PaneHeader>
          <EditorWrap>
            {/* 保存模板对话框 */}
            {showSaveDialog && (
              <SaveTemplateBar>
                <input
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="模板名称(如:查接口状态)"
                  style={{ flex: 1, padding: '6px 10px', fontSize: 12 }}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTemplate()
                    if (e.key === 'Escape') setShowSaveDialog(false)
                  }}
                />
                <button className="btn-primary" style={{ padding: '5px 14px', fontSize: 12 }} onClick={handleSaveTemplate} disabled={!newTemplateName.trim()}>
                  <CheckOutlined /> 保存
                </button>
                <button className="btn-default" style={{ padding: '5px 12px', fontSize: 12 }} onClick={() => setShowSaveDialog(false)}>
                  取消
                </button>
              </SaveTemplateBar>
            )}
            {requestView === 'inner' ? (
              <MonacoEditor
                value={editorContent}
                language="xml"
                readOnly={false}
                onChange={(v) => setEditorContent(v)}
                height="100%"
              />
            ) : (
              <MonacoEditor
                value={activeItem?.requestFull || ''}
                language="xml"
                readOnly={true}
                autoFormat={true}
                height="100%"
              />
            )}
          </EditorWrap>
        </SplitPane>

        <BottomBar>
          <Hint>⌘ / Ctrl + Enter 快速发送</Hint>
          <button className="btn-primary" onClick={handleSend} disabled={loading || !editorContent.trim()}>
            {loading ? <LoadingOutlined /> : <SendOutlined />}
            {loading ? '等待响应…' : '发送 RPC'}
          </button>
        </BottomBar>

        <Divider />

        {/* 响应展示 */}
        <SplitPane $flex={1}>
          <PaneHeader>
            <PaneTitle>
              <ArrowLeftOutlined style={{ color: 'var(--color-link)' }} />
              响应
              {activeItem && (
                <>
                  <span style={{ color: 'var(--color-text-3)', fontWeight: 400 }}>·</span>
                  <span style={{ color: activeItem.status === 'success' ? 'var(--color-status-success)' : 'var(--color-status-error)' }}>
                    {activeItem.presetLabel}
                  </span>
                </>
              )}
            </PaneTitle>
            <PaneSpacer />
            {activeItem?.responseXml && (
              <>
                {/* 格式化 / 原始 切换 */}
                <ViewToggle>
                  <ToggleButton
                    $active={responseFormat === 'pretty'}
                    onClick={() => setResponseFormat('pretty')}
                    title="美化 XML(缩进换行)"
                  >
                    <FormatPainterOutlined /> 格式化
                  </ToggleButton>
                  <ToggleButton
                    $active={responseFormat === 'raw'}
                    onClick={() => setResponseFormat('raw')}
                    title="显示原始未格式化 XML"
                  >
                    <ProfileOutlined /> 原始
                  </ToggleButton>
                </ViewToggle>
                <PaneMeta>{activeItem.responseXml.length} bytes</PaneMeta>
                <IconButton onClick={handleCopy}>
                  {copied ? <CheckOutlined style={{ color: 'var(--color-primary)' }} /> : <CopyOutlined />}
                  {copied ? '已复制' : '复制'}
                </IconButton>
              </>
            )}
          </PaneHeader>
          <EditorWrap>
            {activeItem?.error ? (
              <ErrorBanner>
                <CloseCircleOutlined /> {activeItem.error}
              </ErrorBanner>
            ) : null}
            {activeItem?.responseXml ? (
              <MonacoEditor
                value={activeItem.responseXml}
                language="xml"
                readOnly={true}
                autoFormat={responseFormat === 'pretty'}
                height="100%"
              />
            ) : activeItem ? (
              <EmptyState>
                {activeItem.status === 'pending' ? (
                  <>
                    <EmptyIcon><LoadingOutlined /></EmptyIcon>
                    <div>等待服务器响应…</div>
                  </>
                ) : (
                  <>
                    <EmptyIcon><GlobalOutlined /></EmptyIcon>
                    <div>无响应数据</div>
                  </>
                )}
              </EmptyState>
            ) : (
              <EmptyState>
                <EmptyIcon><ArrowLeftOutlined /></EmptyIcon>
                <div>暂无响应</div>
                <div style={{ fontSize: 12 }}>发送 RPC 后,响应会显示在这里</div>
              </EmptyState>
            )}
          </EditorWrap>
        </SplitPane>
      </RightColumn>
    </Panel>
  )
}
