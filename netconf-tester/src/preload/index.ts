/**
 * Preload —— 通过 contextBridge 暴露安全的 NETCONF API 给渲染进程
 *
 * 渲染进程通过 window.netconf 调用,不直接访问 Node API。
 */

import { contextBridge, ipcRenderer } from 'electron'

export interface ConnectOptions {
  host: string
  port: number
  username: string
  password: string
  timeout?: number
}

export interface HelloResult {
  sessionId: number
  capabilities: string[]
}

export interface RpcLogEntry {
  timestamp: number
  direction: 'send' | 'recv'
  message: string
}

const api = {
  /** 连接 NETCONF 服务器 */
  connect: (opts: ConnectOptions): Promise<HelloResult> =>
    ipcRenderer.invoke('netconf:connect', opts),

  /** 发送 RPC,返回 { request, response }(request 是完整 <rpc> XML) */
  sendRpc: (
    rpc: string,
    timeout?: number,
    meta?: { preset: string; presetLabel: string }
  ): Promise<{ request: string; response: string; dbId: number }> =>
    ipcRenderer.invoke('netconf:sendRpc', rpc, timeout, meta),

  /** 查询指定服务器的 RPC 历史(从 SQLite) */
  getHistory: (host?: string, port?: number): Promise<Array<Record<string, unknown>>> =>
    ipcRenderer.invoke('netconf:getHistory', host, port),

  /** 清空所有 RPC 历史 */
  clearHistory: (): Promise<void> => ipcRenderer.invoke('netconf:clearHistory'),

  /** 保存自定义 RPC 模板 */
  saveTemplate: (name: string, xml: string): Promise<{ id: number; name: string; xml: string; created_at: number }> =>
    ipcRenderer.invoke('netconf:saveTemplate', name, xml),

  /** 获取所有自定义模板 */
  listTemplates: (): Promise<Array<{ id: number; name: string; xml: string; created_at: number }>> =>
    ipcRenderer.invoke('netconf:listTemplates'),

  /** 删除模板 */
  deleteTemplate: (id: number): Promise<void> => ipcRenderer.invoke('netconf:deleteTemplate', id),

  /** 重命名模板 */
  renameTemplate: (id: number, newName: string): Promise<void> =>
    ipcRenderer.invoke('netconf:renameTemplate', id, newName),

  /** 获取已保存的服务器列表 */
  listServers: (): Promise<Array<{ id: number; name: string; host: string; port: number; username: string; password: string; last_used: number }>> =>
    ipcRenderer.invoke('netconf:listServers'),

  /** 删除已保存的服务器 */
  deleteServer: (id: number): Promise<void> => ipcRenderer.invoke('netconf:deleteServer', id),

  /** 重置 notconf 容器内 admin 密码为 admin/admin(密码改飞后的救命按钮) */
  resetDevicePassword: (): Promise<{ ok: boolean; stdout: string; stderr: string }> =>
    ipcRenderer.invoke('netconf:resetDevicePassword'),

  /** 窗口控制(无边框标题栏) */
  windowMinimize: (): void => ipcRenderer.send('window:minimize'),
  windowMaximize: (): void => ipcRenderer.send('window:maximize'),
  windowClose: (): void => ipcRenderer.send('window:close'),

  /** 断开连接 */
  disconnect: (): Promise<void> => ipcRenderer.invoke('netconf:disconnect'),

  /** 订阅日志 */
  onLog: (callback: (entry: RpcLogEntry) => void) => {
    const handler = (_e: unknown, entry: RpcLogEntry) => callback(entry)
    ipcRenderer.on('netconf:log', handler)
    return () => ipcRenderer.removeListener('netconf:log', handler)
  },

  /** 订阅状态变化 */
  onStatus: (callback: (status: string, info?: string) => void) => {
    const handler = (_e: unknown, status: string, info?: string) => callback(status, info)
    ipcRenderer.on('netconf:status', handler)
    return () => ipcRenderer.removeListener('netconf:status', handler)
  }
}

try {
  contextBridge.exposeInMainWorld('netconf', api)
} catch (error) {
  console.error('preload 暴露 API 失败:', error)
}

export type NetconfApi = typeof api
