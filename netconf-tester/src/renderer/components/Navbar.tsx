import styled from 'styled-components'
import { ApiOutlined, SunOutlined, MoonOutlined, ReloadOutlined, MinusOutlined, BorderOutlined, CloseOutlined } from '@ant-design/icons'

interface NavbarProps {
  status: string
  sessionId: number | null
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onReload: () => void
}

const NavbarContainer = styled.div`
  display: flex;
  align-items: center;
  min-height: var(--navbar-height);
  max-height: var(--navbar-height);
  background-color: var(--navbar-background);
  border-bottom: 0.5px solid var(--color-border);
  padding: 0 0 0 14px;
  -webkit-app-region: drag;
  backdrop-filter: blur(20px);
  user-select: none;
`

const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  -webkit-app-region: drag;
`

const LogoIcon = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: linear-gradient(135deg, var(--color-primary) 0%, #009e5c 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  box-shadow: 0 2px 8px var(--color-primary-mute);
  .anticon { font-size: 14px; }
`

const Title = styled.div`
  font-weight: 600;
  color: var(--color-text-1);
  font-size: 13px;
  letter-spacing: 0.3px;
`

const Subtitle = styled.span`
  color: var(--color-text-3);
  font-size: 11px;
  font-weight: 400;
  margin-left: 6px;
  padding-left: 8px;
  border-left: 1px solid var(--color-border);
`

const DragArea = styled.div`
  flex: 1;
  height: 100%;
  -webkit-app-region: drag;
`

const StatusBadge = styled.div<{ $status: string }>`
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 8px;
  background-color: ${(p) =>
    p.$status === 'connected'
      ? 'rgba(0, 185, 107, 0.1)'
      : p.$status === 'error'
        ? 'rgba(255, 77, 80, 0.1)'
        : 'var(--color-background-soft)'};
  border: 0.5px solid
    ${(p) =>
      p.$status === 'connected'
        ? 'rgba(0, 185, 107, 0.3)'
        : p.$status === 'error'
          ? 'rgba(255, 77, 80, 0.3)'
          : 'var(--color-border)'};
  font-size: 12px;
  color: var(--color-text-2);
  -webkit-app-region: no-drag;
  transition: all 0.3s ease;
  margin: 0 6px;
`

const Dot = styled.span<{ $status: string }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: ${(p) =>
    p.$status === 'connected'
      ? 'var(--color-status-success)'
      : p.$status === 'connecting'
        ? 'var(--color-status-warning)'
        : p.$status === 'error'
          ? 'var(--color-status-error)'
          : 'var(--color-text-3)'};
  ${(p) => p.$status === 'connected' && 'animation: pulse-green 1.5s infinite;'}
`

const SessionInfo = styled.span`
  color: var(--color-text-3);
  font-family: var(--code-font-family);
  font-size: 11px;
  margin-left: 2px;
`

const IconButton = styled.button`
  background: transparent;
  border: none;
  cursor: pointer;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  color: var(--color-text-2);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  -webkit-app-region: no-drag;
  &:hover {
    background-color: var(--color-hover);
    color: var(--color-text-1);
  }
  .anticon { font-size: 15px; }
`

/* Windows 风格窗口控制按钮 */
const WindowControls = styled.div`
  display: flex;
  align-items: stretch;
  -webkit-app-region: no-drag;
  margin-left: 4px;
`

const WinBtn = styled.button<{ $variant: 'min' | 'max' | 'close' }>`
  width: 46px;
  height: var(--navbar-height);
  border: none;
  background: transparent;
  color: var(--color-text-2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, color 0.15s ease;
  .anticon { font-size: 13px; }
  &:hover {
    background-color: ${(p) =>
      p.$variant === 'close' ? '#e81123' : 'var(--color-hover)'};
    color: ${(p) => (p.$variant === 'close' ? '#fff' : 'var(--color-text-1)')};
  }
  &:active {
    background-color: ${(p) =>
      p.$variant === 'close' ? '#f1707a' : 'var(--color-active)'};
  }
`

export default function Navbar({ status, sessionId, theme, onToggleTheme, onReload }: NavbarProps) {
  const statusText =
    status === 'connected' ? '已连接' :
    status === 'connecting' ? '连接中…' :
    status === 'error' ? '连接错误' : '未连接'

  return (
    <NavbarContainer>
      <Logo>
        <LogoIcon><ApiOutlined /></LogoIcon>
        <Title>NETCONF Tester</Title>
        <Subtitle>设备接口测试工具</Subtitle>
      </Logo>
      <DragArea />
      <StatusBadge $status={status}>
        <Dot className="status-dot" $status={status} />
        {statusText}
        {sessionId && <SessionInfo>· session #{sessionId}</SessionInfo>}
      </StatusBadge>
      <IconButton onClick={onReload} title="刷新页面 (Ctrl+R)">
        <ReloadOutlined />
      </IconButton>
      <IconButton onClick={onToggleTheme} title="切换主题">
        {theme === 'dark' ? <SunOutlined /> : <MoonOutlined />}
      </IconButton>
      <WindowControls>
        <WinBtn $variant="min" onClick={() => window.netconf.windowMinimize()} title="最小化">
          <MinusOutlined />
        </WinBtn>
        <WinBtn $variant="max" onClick={() => window.netconf.windowMaximize()} title="最大化/还原">
          <BorderOutlined />
        </WinBtn>
        <WinBtn $variant="close" onClick={() => window.netconf.windowClose()} title="关闭">
          <CloseOutlined />
        </WinBtn>
      </WindowControls>
    </NavbarContainer>
  )
}
