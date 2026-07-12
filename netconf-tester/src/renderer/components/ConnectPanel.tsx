import { useState, useEffect } from 'react'
import styled from 'styled-components'
import {
  LinkOutlined,
  CloseCircleOutlined,
  CheckCircleFilled,
  WarningOutlined,
  GlobalOutlined,
  UserOutlined,
  LockOutlined,
  NumberOutlined,
  ThunderboltOutlined,
  DeleteOutlined,
  HistoryOutlined,
  SafetyOutlined,
  LoadingOutlined
} from '@ant-design/icons'

interface ConnectPanelProps {
  status: string
  loading: boolean
  lastError: string
  hello: { sessionId: number; capabilities: string[] } | null
  onConnect: (opts: { host: string; port: number; username: string; password: string }) => Promise<any>
  onDisconnect: () => Promise<void>
}

const Panel = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 32px 36px;
  display: flex;
  flex-direction: column;
  gap: 20px;
`

const Header = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`

const PanelTitle = styled.h2`
  font-size: 22px;
  color: var(--color-text-1);
  font-weight: 600;
  letter-spacing: -0.3px;
`

const PanelDesc = styled.p`
  color: var(--color-text-2);
  font-size: 13px;
`

const FormCard = styled.div`
  background-color: var(--color-background-soft);
  border: 0.5px solid var(--color-border);
  border-radius: 14px;
  padding: 26px;
  width: 100%;
  backdrop-filter: blur(20px);
`

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
`

const Label = styled.label`
  font-size: 11px;
  color: var(--color-text-2);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`

const InputWrap = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  .input-icon {
    position: absolute;
    left: 12px;
    color: var(--color-text-3);
    z-index: 1;
    pointer-events: none;
    .anticon { font-size: 14px; }
  }
  input {
    width: 100%;
    padding-left: 36px;
  }
`

const Row = styled.div`
  display: flex;
  gap: 12px;
  align-items: flex-end;
`

const ButtonRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
`

const ErrorBox = styled.div`
  background-color: rgba(255, 77, 80, 0.08);
  border: 0.5px solid rgba(255, 77, 80, 0.3);
  border-radius: 10px;
  padding: 12px 14px;
  color: var(--color-error);
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
`

const SuccessBox = styled.div`
  background: linear-gradient(135deg, rgba(0, 185, 107, 0.08), rgba(0, 185, 107, 0.02));
  border: 0.5px solid rgba(0, 185, 107, 0.25);
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
`

const SuccessHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--color-primary);
  font-weight: 600;
  .anticon { font-size: 16px; }
`

const StatRow = styled.div`
  display: flex;
  gap: 20px;
`

const Stat = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`

const StatLabel = styled.span`
  font-size: 10px;
  color: var(--color-text-3);
  text-transform: uppercase;
  letter-spacing: 0.5px;
`

const StatValue = styled.span`
  font-size: 15px;
  color: var(--color-text-1);
  font-family: var(--code-font-family);
  font-weight: 500;
`

const CapList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
`

const CapTag = styled.span`
  font-size: 10px;
  font-family: var(--code-font-family);
  background: var(--color-background-mute);
  border: 0.5px solid var(--color-border);
  border-radius: 4px;
  padding: 2px 6px;
  color: var(--color-text-2);
`

const TipBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  background-color: var(--color-background-soft);
  border-left: 3px solid var(--color-primary-soft);
  border-radius: 0 8px 8px 0;
  font-size: 12px;
  color: var(--color-text-2);
  width: 100%;
  line-height: 1.7;
`

/* ===== 重置设备密码 Modal ===== */
const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  animation: fade-in 0.15s ease;
  @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
`

const ModalCard = styled.div`
  background: var(--color-background-soft);
  border: 0.5px solid var(--color-border);
  border-radius: 16px;
  padding: 28px;
  width: 440px;
  max-width: 90vw;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
  gap: 16px;
`

const ModalTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-1);
  .anticon { font-size: 18px; color: var(--color-warning, #faad14); }
`

const ModalBody = styled.div`
  font-size: 13px;
  color: var(--color-text-2);
  line-height: 1.7;
  code {
    font-family: var(--code-font-family);
    background: var(--color-background-mute);
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 12px;
    color: var(--color-text-1);
  }
`

const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
`

const ResetResult = styled.div<{ $ok?: boolean }>`
  font-size: 12px;
  font-family: var(--code-font-family);
  white-space: pre-wrap;
  word-break: break-all;
  background: var(--color-background-mute);
  border: 0.5px solid var(--color-border);
  border-radius: 8px;
  padding: 10px 12px;
  max-height: 160px;
  overflow-y: auto;
  color: ${(p) => (p.$ok ? 'var(--color-status-success, #00b96b)' : 'var(--color-error)')};
`

/* ===== 快速连接区域 ===== */
const ServerListSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 520px;
`

const ServerListHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--color-text-3);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  .anticon { color: var(--color-text-2); }
`

const ServerList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`

const ServerItem = styled.button<{ $disabled?: boolean }>`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 0.5px solid var(--color-border);
  background-color: var(--color-background-soft);
  cursor: ${(p) => (p.$disabled ? 'not-allowed' : 'pointer')};
  opacity: ${(p) => (p.$disabled ? 0.5 : 1)};
  transition: all 0.15s ease;
  text-align: left;
  width: 100%;
  &:hover {
    background-color: ${(p) => (p.$disabled ? 'var(--color-background-soft)' : 'var(--color-hover)')};
    border-color: ${(p) => (p.$disabled ? 'var(--color-border)' : 'var(--color-primary-soft)')};
  }
`

const ServerIcon = styled.div`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background-color: var(--color-primary-mute);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--color-primary);
  .anticon { font-size: 15px; }
`

const ServerInfo = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
`

const ServerName = styled.div`
  font-size: 13px;
  color: var(--color-text-1);
  font-family: var(--code-font-family);
  font-weight: 500;
`

const ServerMeta = styled.div`
  font-size: 11px;
  color: var(--color-text-3);
`

const ServerDelete = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  color: var(--color-text-3);
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
  .anticon { font-size: 13px; }
  &:hover {
    color: var(--color-error);
    background-color: rgba(255, 77, 80, 0.1);
  }
`

export default function ConnectPanel({
  status, loading, lastError, hello, onConnect, onDisconnect
}: ConnectPanelProps) {
  const [host, setHost] = useState('127.0.0.1')
  const [port, setPort] = useState('830')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin')

  const connected = status === 'connected'

  // 已保存的服务器列表
  const [servers, setServers] = useState<Array<{
    id: number; name: string; host: string; port: number; username: string; password: string; last_used: number
  }>>([])

  // 加载服务器列表
  const refreshServers = async () => {
    try {
      const list = await window.netconf.listServers()
      setServers(list)
    } catch { /* ignore */ }
  }

  useEffect(() => {
    refreshServers()
  }, [])

  const handleConnect = () => {
    onConnect({ host, port: Number(port), username, password })
  }

  // 快速连接:点击已保存的服务器直接连接
  const handleQuickConnect = (srv: typeof servers[0]) => {
    setHost(srv.host)
    setPort(String(srv.port))
    setUsername(srv.username)
    setPassword(srv.password)
    onConnect({ host: srv.host, port: srv.port, username: srv.username, password: srv.password })
  }

  // 删除已保存的服务器
  const handleDeleteServer = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    await window.netconf.deleteServer(id)
    refreshServers()
  }

  // 重置设备密码
  const [resetModalOpen, setResetModalOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetResult, setResetResult] = useState<{ ok: boolean; text: string } | null>(null)

  const handleResetPassword = async () => {
    setResetting(true)
    setResetResult(null)
    try {
      const res = await window.netconf.resetDevicePassword()
      const text = res.stdout || res.stderr || (res.ok ? '已重置' : '无输出')
      setResetResult({ ok: res.ok, text })
      if (res.ok) {
        // 重置成功后把密码框刷回 admin,方便直接重连
        setPassword('admin')
      }
    } catch (e: any) {
      setResetResult({ ok: false, text: e?.message || String(e) })
    } finally {
      setResetting(false)
    }
  }

  return (
    <Panel>
      <Header>
        <PanelTitle>连接 NETCONF 服务器</PanelTitle>
        <PanelDesc>通过 SSH 建立 NETCONF 会话,握手成功后即可发送 RPC 探测设备接口</PanelDesc>
      </Header>

      <FormCard>
        <Row>
          <Field style={{ flex: 2 }}>
            <Label>主机地址</Label>
            <InputWrap>
              <span className="input-icon"><GlobalOutlined /></span>
              <input value={host} onChange={(e) => setHost(e.target.value)} disabled={connected || loading} placeholder="127.0.0.1" />
            </InputWrap>
          </Field>
          <Field style={{ flex: 1 }}>
            <Label>端口</Label>
            <InputWrap>
              <span className="input-icon"><NumberOutlined /></span>
              <input value={port} onChange={(e) => setPort(e.target.value)} disabled={connected || loading} placeholder="830" type="number" />
            </InputWrap>
          </Field>
        </Row>

        <Row>
          <Field style={{ flex: 2 }}>
            <Label>用户名</Label>
            <InputWrap>
              <span className="input-icon"><UserOutlined /></span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} disabled={connected || loading} placeholder="admin" />
            </InputWrap>
          </Field>
          <Field style={{ flex: 1 }}>
            <Label>密码</Label>
            <InputWrap>
              <span className="input-icon"><LockOutlined /></span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={connected || loading} placeholder="admin" />
            </InputWrap>
          </Field>
        </Row>

        <ButtonRow>
          {!connected ? (
            <>
              <button className="btn-primary" onClick={handleConnect} disabled={loading}>
                <LinkOutlined />
                {loading ? '连接中…' : '建立连接'}
              </button>
              <button
                className="btn-default"
                onClick={() => { setResetResult(null); setResetModalOpen(true) }}
                title="密码改飞连不上时,一键把容器内 admin 密码重置回 admin/admin"
              >
                <SafetyOutlined />
                重置设备密码
              </button>
            </>
          ) : (
            <>
              <button className="btn-danger" onClick={onDisconnect} disabled={loading}>
                <CloseCircleOutlined />
                断开连接
              </button>
              <span style={{ color: 'var(--color-status-success)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                <CheckCircleFilled /> 会话已建立
              </span>
            </>
          )}
        </ButtonRow>

        {lastError && (
          <ErrorBox>
            <WarningOutlined /> {lastError}
          </ErrorBox>
        )}

        {connected && hello && (
          <SuccessBox>
            <SuccessHeader><CheckCircleFilled /> 握手成功</SuccessHeader>
            <StatRow>
              <Stat>
                <StatLabel>Session ID</StatLabel>
                <StatValue>{hello.sessionId}</StatValue>
              </Stat>
              <Stat>
                <StatLabel>能力数</StatLabel>
                <StatValue>{hello.capabilities.length}</StatValue>
              </Stat>
            </StatRow>
            <CapList>
              {hello.capabilities.slice(0, 14).map((c, i) => (
                <CapTag key={i}>{c.split(':').pop()?.split('?')[0]}</CapTag>
              ))}
              {hello.capabilities.length > 14 && <CapTag>+{hello.capabilities.length - 14}</CapTag>}
            </CapList>
          </SuccessBox>
        )}
      </FormCard>

      {/* 快速连接:已保存的服务器列表 */}
      {servers.length > 0 && (
        <ServerListSection>
          <ServerListHeader>
            <HistoryOutlined style={{ fontSize: 13 }} /> 快速连接
            <span style={{ marginLeft: 'auto', color: 'var(--color-text-3)', fontSize: 11 }}>{servers.length} 个</span>
          </ServerListHeader>
          <ServerList>
            {servers.map((srv) => (
              <ServerItem key={srv.id} onClick={() => handleQuickConnect(srv)} $disabled={connected || loading}>
                <ServerIcon><ThunderboltOutlined /></ServerIcon>
                <ServerInfo>
                  <ServerName>{srv.username}<span style={{ color: 'var(--color-text-3)' }}>@</span>{srv.host}<span style={{ color: 'var(--color-text-3)' }}>:{srv.port}</span></ServerName>
                  <ServerMeta>最后连接: {new Date(srv.last_used).toLocaleString('zh-CN', { hour12: false })}</ServerMeta>
                </ServerInfo>
                <ServerDelete onClick={(e) => handleDeleteServer(srv.id, e)}>
                  <DeleteOutlined />
                </ServerDelete>
              </ServerItem>
            ))}
          </ServerList>
        </ServerListSection>
      )}

      <TipBox>
        <div>💡 默认参数对应本机 notconf 模拟器(127.0.0.1:830,admin / admin)</div>
        <div>💡 握手成功后,左侧 RPC / 日志 / 能力 图标变为可用</div>
      </TipBox>

      {resetModalOpen && (
        <ModalOverlay onClick={() => !resetting && setResetModalOpen(false)}>
          <ModalCard onClick={(e) => e.stopPropagation()}>
            <ModalTitle>
              <SafetyOutlined />
              重置设备密码
            </ModalTitle>
            <ModalBody>
              将通过 WSL 执行容器内 <code>reset-pw.py</code>,把 notconf 的 <code>admin</code> 密码重置为 <code>admin/admin</code>。
              <br />
              适用于改密码后失联的场景。重置成功后密码框会自动刷回 <code>admin</code>,可直接重新连接。
            </ModalBody>

            {resetResult && (
              <ResetResult $ok={resetResult.ok}>
                {resetResult.ok ? '✓ ' : '✗ '}
                {resetResult.text}
              </ResetResult>
            )}

            <ModalActions>
              <button
                className="btn-default"
                onClick={() => setResetModalOpen(false)}
                disabled={resetting}
              >
                {resetResult?.ok ? '关闭' : '取消'}
              </button>
              {!resetResult?.ok && (
                <button className="btn-primary" onClick={handleResetPassword} disabled={resetting}>
                  {resetting ? <><LoadingOutlined /> 重置中…</> : <><SafetyOutlined /> 确认重置</>}
                </button>
              )}
            </ModalActions>
          </ModalCard>
        </ModalOverlay>
      )}
    </Panel>
  )
}
