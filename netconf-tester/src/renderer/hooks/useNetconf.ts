/**
 * useNetconf —— NETCONF 连接与交互的状态管理
 *
 * 封装 window.netconf API,提供 React 友好的状态接口。
 */

import { useState, useEffect, useCallback } from 'react'

export interface HelloResult {
  sessionId: number
  capabilities: string[]
}

export interface RpcLogEntry {
  id: number
  timestamp: number
  direction: 'send' | 'recv'
  message: string
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface DefaultConnectOpts {
  host: string
  port: number
  username: string
  password: string
}

export function useNetconf() {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected')
  const [statusInfo, setStatusInfo] = useState<string>('')
  const [hello, setHello] = useState<HelloResult | null>(null)
  const [lastResponse, setLastResponse] = useState<string>('')
  const [lastError, setLastError] = useState<string>('')
  const [loading, setLoading] = useState(false)

  // 订阅状态变化
  useEffect(() => {
    const offStatus = window.netconf.onStatus((s, info) => {
      setStatus(s as ConnectionStatus)
      setStatusInfo(info ?? '')
      if (s !== 'connected') {
        setHello(null)
      }
    })
    return () => {
      offStatus()
    }
  }, [])

  const connect = useCallback(async (opts: DefaultConnectOpts) => {
    setLoading(true)
    setLastError('')
    try {
      const result = await window.netconf.connect(opts)
      setHello(result)
      return result
    } catch (e: any) {
      setLastError(e.message || String(e))
      throw e
    } finally {
      setLoading(false)
    }
  }, [])

  const sendRpc = useCallback(
    async (
      rpc: string,
      timeout?: number,
      meta?: { preset: string; presetLabel: string }
    ): Promise<{ request: string; response: string }> => {
      setLoading(true)
      setLastError('')
      try {
        const result = await window.netconf.sendRpc(rpc, timeout, meta)
        setLastResponse(result.response)
        return { request: result.request, response: result.response }
      } catch (e: any) {
        setLastError(e.message || String(e))
        throw e
      } finally {
        setLoading(false)
      }
    },
    []
  )

  /** 从 SQLite 加载指定服务器的历史 */
  const loadHistory = useCallback(async (host: string, port: number) => {
    return await window.netconf.getHistory(host, port)
  }, [])

  /** 清空所有历史 */
  const clearAllHistory = useCallback(async () => {
    await window.netconf.clearHistory()
  }, [])

  const disconnect = useCallback(async () => {
    await window.netconf.disconnect()
    setHello(null)
    setStatus('disconnected')
  }, [])

  return {
    status,
    statusInfo,
    hello,
    lastResponse,
    lastError,
    loading,
    connect,
    sendRpc,
    disconnect,
    loadHistory,
    clearAllHistory
  }
}
