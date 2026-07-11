import styled from 'styled-components'
import {
  ApiOutlined,
  ThunderboltOutlined,
  CodeOutlined,
  InfoCircleOutlined
} from '@ant-design/icons'

export type ViewKey = 'connect' | 'rpc' | 'capabilities'

interface SidebarProps {
  active: ViewKey
  onChange: (v: ViewKey) => void
  connected: boolean
}

const SidebarContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 0 14px 0;
  width: var(--sidebar-width);
  min-width: var(--sidebar-width);
  background-color: var(--navbar-background);
  gap: 4px;
  border-right: 0.5px solid var(--color-border-soft);
`

const IconBtn = styled.button<{ $active: boolean; $disabled?: boolean }>`
  width: 38px;
  height: 38px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 10px;
  border: 0.5px solid transparent;
  background: transparent;
  cursor: ${(p) => (p.$disabled ? 'not-allowed' : 'pointer')};
  opacity: ${(p) => (p.$disabled ? 0.25 : 1)};
  color: var(--color-text-2);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  &:hover {
    background-color: var(--color-background-soft);
    color: var(--color-text-1);
  }
  &.active {
    background-color: var(--color-primary-mute);
    color: var(--color-primary);
    border-color: var(--color-primary-soft);
  }
  .anticon { font-size: 17px; }
`

const Badge = styled.span`
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 8px;
  background-color: var(--color-primary);
  color: white;
  font-size: 9px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px var(--navbar-background);
`

const Divider = styled.hr`
  width: 60%;
  margin: 6px 0;
  border: none;
  border-bottom: 0.5px solid var(--color-border);
`

const Tooltip = styled.span`
  position: absolute;
  left: 46px;
  top: 50%;
  transform: translateY(-50%) translateX(-4px);
  background: var(--color-background-mute);
  color: var(--color-text-1);
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: all 0.2s ease;
  z-index: 100;
  border: 0.5px solid var(--color-border);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  ${IconBtn}:hover & {
    opacity: 1;
    transform: translateY(-50%) translateX(0);
  }
`

const Spacer = styled.div`flex: 1;`

interface ItemDef {
  key: ViewKey
  icon: React.ReactNode
  label: string
  needConnect?: boolean
}

const ITEMS: ItemDef[] = [
  { key: 'connect', icon: <ApiOutlined />, label: '连接管理' },
  { key: 'rpc', icon: <ThunderboltOutlined />, label: 'RPC 调试', needConnect: true },
  { key: 'capabilities', icon: <CodeOutlined />, label: '能力清单', needConnect: true }
]

export default function Sidebar({ active, onChange, connected }: SidebarProps) {
  return (
    <SidebarContainer>
      {ITEMS.map((item) => {
        const disabled = item.needConnect && !connected
        return (
          <IconBtn
            key={item.key}
            className={active === item.key ? 'active' : ''}
            $active={active === item.key}
            $disabled={disabled}
            onClick={() => !disabled && onChange(item.key)}
          >
            {item.icon}
            <Tooltip>{item.label}</Tooltip>
          </IconBtn>
        )
      })}
      <Divider />
      <Spacer />
      <IconBtn
        $active={false}
        onClick={() => window.open('https://github.com/notconf/notconf', '_blank')}
        title="关于"
      >
        <InfoCircleOutlined />
        <Tooltip>关于 notconf</Tooltip>
      </IconBtn>
    </SidebarContainer>
  )
}
