/**
 * IPC Handlers —— 主进程 NETCONF + RPC 历史 IPC 接口
 */

import { ipcMain, type BrowserWindow } from 'electron'
import { execFile } from 'node:child_process'
import { NetconfClient, type RpcLogEntry, type ConnectOptions } from '../netconf/client'
import {
  initDatabase,
  insertRpcHistory,
  updateRpcHistory,
  updateRequestFull,
  getRpcHistory,
  clearRpcHistory,
  closeDatabase,
  saveTemplate,
  listTemplates,
  deleteTemplate,
  renameTemplate,
  saveServer,
  listServers,
  deleteServer,
  type RpcHistoryRecord,
  type RpcTemplate,
  type ServerConfig
} from '../db'

let client: NetconfClient | null = null
let mainWindow: BrowserWindow | null = null
let currentServer: { host: string; port: number } | null = null

/** 初始化数据库(应用启动时调用) */
export function initApp(win: BrowserWindow): void {
  mainWindow = win
  initDatabase()
  registerNetconfIpc()
}

/** 注册所有 IPC handler */
function registerNetconfIpc(): void {
  const ensureClient = (): NetconfClient => {
    if (!client) {
      client = new NetconfClient()
      client.onLog((entry: RpcLogEntry) => {
        mainWindow?.webContents.send('netconf:log', entry)
      })
      client.onStatus((status, info) => {
        mainWindow?.webContents.send('netconf:status', status, info)
      })
    }
    return client
  }

  // 连接
  ipcMain.handle('netconf:connect', async (_event, opts: ConnectOptions) => {
    try {
      const c = ensureClient()
      const result = await c.connect(opts)
      currentServer = { host: opts.host, port: opts.port }
      // 连接成功后自动保存服务器配置
      try {
        saveServer({
          host: opts.host,
          port: opts.port,
          username: opts.username,
          password: opts.password
        })
      } catch { /* 保存失败不影响连接 */ }
      return result
    } catch (e: any) {
      throw new Error(e.message || '连接失败')
    }
  })

  // 发送 RPC + 存历史
  ipcMain.handle(
    'netconf:sendRpc',
    async (_event, rpc: string, timeout?: number, meta?: { preset: string; presetLabel: string }) => {
      if (!client || !client.isConnected()) {
        throw new Error('未连接 NETCONF 服务器')
      }

      const host = currentServer?.host ?? 'unknown'
      const port = currentServer?.port ?? 0
      const timestamp = Date.now()

      // 先插入 pending 记录,拿到 id
      const dbId = insertRpcHistory({
        server_host: host,
        server_port: port,
        preset: meta?.preset ?? 'custom',
        preset_label: meta?.presetLabel ?? 'RPC',
        timestamp,
        status: 'pending',
        request_inner: rpc,
        request_full: rpc,
        response_xml: '',
        error: null,
        elapsed_ms: null
      })

      const startTime = Date.now()
      try {
        const { request, response } = await client.sendRpc(rpc, timeout)
        const elapsed = Date.now() - startTime
        // 更新为成功
        updateRpcHistory(dbId, {
          status: 'success',
          response_xml: response,
          error: null,
          elapsed_ms: elapsed
        })
        // 同步更新 request_full(包装后的完整 RPC),用 db 模块的专用方法
        updateRequestFull(dbId, request)
        return { request, response, dbId }
      } catch (e: any) {
        const elapsed = Date.now() - startTime
        updateRpcHistory(dbId, {
          status: 'error',
          response_xml: '',
          error: e.message,
          elapsed_ms: elapsed
        })
        throw e
      }
    }
  )

  // 断开
  ipcMain.handle('netconf:disconnect', async () => {
    if (client) {
      client.disconnect()
    }
    currentServer = null
  })

  // 查询 RPC 历史(按当前服务器过滤)
  ipcMain.handle('netconf:getHistory', (_event, host?: string, port?: number) => {
    if (host && port) {
      return getRpcHistory(host, port)
    }
    if (currentServer) {
      return getRpcHistory(currentServer.host, currentServer.port)
    }
    return []
  })

  // 清空所有历史
  ipcMain.handle('netconf:clearHistory', () => {
    clearRpcHistory()
  })

  // 保存自定义模板
  ipcMain.handle('netconf:saveTemplate', (_event, name: string, xml: string) => {
    return saveTemplate(name, xml)
  })

  // 获取所有模板
  ipcMain.handle('netconf:listTemplates', () => {
    return listTemplates()
  })

  // 删除模板
  ipcMain.handle('netconf:deleteTemplate', (_event, id: number) => {
    deleteTemplate(id)
  })

  // 重命名模板
  ipcMain.handle('netconf:renameTemplate', (_event, id: number, newName: string) => {
    renameTemplate(id, newName)
  })

  // 获取已保存的服务器列表
  ipcMain.handle('netconf:listServers', () => {
    return listServers()
  })

  // 删除服务器
  ipcMain.handle('netconf:deleteServer', (_event, id: number) => {
    deleteServer(id)
  })

  // 重置 notconf 容器内 admin 密码为 admin/admin
  // 通过 WSL 调用容器里的 reset-pw.py,改完即可用默认密码重新连接
  ipcMain.handle('netconf:resetDevicePassword', async () => {
    return new Promise<{ ok: boolean; stdout: string; stderr: string }>((resolve) => {
      // wsl -e bash -c "docker exec notconf python3 /yang-modules/reset-pw.py"
      execFile(
        'wsl',
        ['-e', 'bash', '-c', 'docker exec notconf python3 /yang-modules/reset-pw.py'],
        { timeout: 30000, windowsHide: true },
        (err, stdout, stderr) => {
          const out = (stdout || '').trim()
          const errOut = (stderr || '').trim()
          // reset-pw.py 正常退出且输出含"已重置"即视为成功;
          // 即使脚本末尾有非致命报错(如 value 属性兼容问题),只要密码已写入就判成功
          const success = !err || out.includes('已重置')
          resolve({ ok: success, stdout: out, stderr: errOut })
        }
      )
    })
  })
}

/** 清理(应用退出时调用) */
export function cleanupApp(): void {
  if (client) {
    client.disconnect()
    client = null
  }
  closeDatabase()
}

export type { RpcHistoryRecord, RpcTemplate, ServerConfig }
