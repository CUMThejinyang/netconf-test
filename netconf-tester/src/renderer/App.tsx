import { useState, useEffect, useRef } from 'react'
import styled from 'styled-components'
import Navbar from './components/Navbar'
import Sidebar, { type ViewKey } from './components/Sidebar'
import ConnectPanel from './components/ConnectPanel'
import RpcPanel from './components/RpcPanel'
import CapabilitiesView from './components/CapabilitiesView'
import { useNetconf } from './hooks/useNetconf'

const AppContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background-color: var(--color-background);
`

const MainArea = styled.div`
  display: flex;
  flex: 1;
  overflow: hidden;
`

const ContentArea = styled.div`
  display: flex;
  flex: 1;
  overflow: hidden;
  background-color: var(--color-background);
  border-top: 0.5px solid var(--color-border);
  border-top-left-radius: 12px;
  border-left: 0.5px solid var(--color-border);
  overflow: hidden;
`

export default function App() {
  const netconf = useNetconf()
  const [activeView, setActiveView] = useState<ViewKey>('connect')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [connectHost, setConnectHost] = useState('127.0.0.1')
  const [connectPort, setConnectPort] = useState(830)

  useEffect(() => {
    document.body.setAttribute('theme-mode', theme)
  }, [theme])

  const connected = netconf.status === 'connected'
  const prevConnected = useRef(false)

  // 仅在"首次连接成功"时自动跳转到 RPC 页;之后手动切回连接页不会被弹走
  useEffect(() => {
    if (connected && !prevConnected.current) {
      setActiveView('rpc')
    }
    prevConnected.current = connected
  }, [connected])

  return (
    <AppContainer>
      <Navbar
        status={netconf.status}
        sessionId={netconf.hello?.sessionId ?? null}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onReload={() => window.location.reload()}
      />
      <MainArea>
        <Sidebar
          active={activeView}
          onChange={setActiveView}
          connected={connected}
        />
        <ContentArea>
          {activeView === 'connect' && (
            <ConnectPanel
              status={netconf.status}
              loading={netconf.loading}
              lastError={netconf.lastError}
              hello={netconf.hello}
              onConnect={(opts) => {
                setConnectHost(opts.host)
                setConnectPort(opts.port)
                return netconf.connect(opts)
              }}
              onDisconnect={netconf.disconnect}
            />
          )}
          {activeView === 'rpc' && (
            <RpcPanel
              loading={netconf.loading}
              onSend={netconf.sendRpc}
              loadHistory={netconf.loadHistory}
              connected={connected}
              connectHost={connectHost}
              connectPort={connectPort}
            />
          )}
          {activeView === 'capabilities' && <CapabilitiesView hello={netconf.hello} />}
        </ContentArea>
      </MainArea>
    </AppContainer>
  )
}
