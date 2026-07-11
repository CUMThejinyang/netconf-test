/**
 * 数据库层 —— 用 electron-store(JSON 持久化)存储 RPC 历史
 *
 * 不用 better-sqlite3(需原生编译),改用 electron-store:
 * - 零原生依赖,无需 node-gyp / Python / C++ 工具链
 * - 数据量小(几 MB 级),JSON 完全够用
 * - 存储位置:Electron userData 目录下的 rpc-history.json
 */

import Store from 'electron-store'

export interface RpcHistoryRecord {
  id: number
  server_host: string
  server_port: number
  preset: string
  preset_label: string
  timestamp: number
  status: 'pending' | 'success' | 'error'
  request_inner: string
  request_full: string
  response_xml: string
  error?: string | null
  elapsed_ms?: number | null
}

interface StoreSchema {
  records: RpcHistoryRecord[]
  nextId: number
  templates: RpcTemplate[]
  servers: ServerConfig[]
}

/** 已保存的服务器连接配置 */
export interface ServerConfig {
  id: number
  name: string        // 显示名(自动生成,如 admin@127.0.0.1:830)
  host: string
  port: number
  username: string
  password: string
  created_at: number
  last_used: number   // 最后连接时间,用于排序
}

/** 自定义 RPC 模板 */
export interface RpcTemplate {
  id: number
  name: string
  xml: string
  created_at: number
}

let store: Store<StoreSchema> | null = null

/** 初始化(应用启动时调用) */
export function initDatabase(): void {
  store = new Store<StoreSchema>({
    name: 'rpc-history',
    defaults: {
      records: [],
      nextId: 1,
      templates: [],
      servers: []
    }
  })
}

/** 插入一条 RPC 历史,返回分配的 id */
export function insertRpcHistory(record: Omit<RpcHistoryRecord, 'id'>): number {
  if (!store) throw new Error('存储未初始化')
  const id = store.get('nextId', 1)
  const newRecord: RpcHistoryRecord = { ...record, id }
  const records = store.get('records', [])
  records.push(newRecord)
  // 最多保留 1000 条,防止无限增长
  if (records.length > 1000) {
    records.splice(0, records.length - 1000)
  }
  store.set('records', records)
  store.set('nextId', id + 1)
  return id
}

/** 更新一条 RPC 历史的状态/响应 */
export function updateRpcHistory(
  id: number,
  data: { status: string; response_xml: string; error?: string | null; elapsed_ms?: number | null }
): void {
  if (!store) throw new Error('存储未初始化')
  const records = store.get('records', [])
  const idx = records.findIndex((r) => r.id === id)
  if (idx !== -1) {
    records[idx] = {
      ...records[idx],
      status: data.status as RpcHistoryRecord['status'],
      response_xml: data.response_xml,
      error: data.error ?? null,
      elapsed_ms: data.elapsed_ms ?? null
    }
    store.set('records', records)
  }
}

/** 单独更新 request_full 字段(包装后的完整 RPC) */
export function updateRequestFull(id: number, requestFull: string): void {
  if (!store) throw new Error('存储未初始化')
  const records = store.get('records', [])
  const idx = records.findIndex((r) => r.id === id)
  if (idx !== -1) {
    records[idx].request_full = requestFull
    store.set('records', records)
  }
}

/** 查询指定服务器的 RPC 历史(最近 1000 条,按时间倒序) */
export function getRpcHistory(serverHost: string, serverPort: number): RpcHistoryRecord[] {
  if (!store) throw new Error('存储未初始化')
  const records = store.get('records', [])
  return records
    .filter((r) => r.server_host === serverHost && r.server_port === serverPort)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 1000)
}

/** 清空所有历史 */
export function clearRpcHistory(): void {
  if (!store) throw new Error('存储未初始化')
  store.set('records', [])
  store.set('nextId', 1)
}

/** 清空所有模板 */
export function clearTemplates(): void {
  if (!store) throw new Error('存储未初始化')
  store.set('templates', [])
}

/** 保存一个自定义模板,返回新模板 */
export function saveTemplate(name: string, xml: string): RpcTemplate {
  if (!store) throw new Error('存储未初始化')
  const templates = store.get('templates', [])
  const maxId = templates.reduce((mx, t) => Math.max(mx, t.id), 0)
  const tpl: RpcTemplate = { id: maxId + 1, name, xml, created_at: Date.now() }
  templates.push(tpl)
  store.set('templates', templates)
  return tpl
}

/** 获取所有模板 */
export function listTemplates(): RpcTemplate[] {
  if (!store) throw new Error('存储未初始化')
  return store.get('templates', []).sort((a, b) => b.created_at - a.created_at)
}

/** 删除一个模板 by id */
export function deleteTemplate(id: number): void {
  if (!store) throw new Error('存储未初始化')
  const templates = store.get('templates', []).filter((t) => t.id !== id)
  store.set('templates', templates)
}

/** 重命名模板 */
export function renameTemplate(id: number, newName: string): void {
  if (!store) throw new Error('存储未初始化')
  const templates = store.get('templates', [])
  const idx = templates.findIndex((t) => t.id === id)
  if (idx !== -1) {
    templates[idx].name = newName
    store.set('templates', templates)
  }
}

/** 保存或更新服务器配置(按 host+port+username 去重,已存在则更新) */
export function saveServer(srv: Omit<ServerConfig, 'id' | 'name' | 'created_at' | 'last_used'>): ServerConfig {
  if (!store) throw new Error('存储未初始化')
  const servers = store.get('servers', [])
  // 查找是否已存在(同 host+port+username)
  const idx = servers.findIndex(
    (s) => s.host === srv.host && s.port === srv.port && s.username === srv.username
  )
  const now = Date.now()
  if (idx !== -1) {
    // 更新密码和最后使用时间
    servers[idx].password = srv.password
    servers[idx].last_used = now
    store.set('servers', servers)
    return servers[idx]
  }
  // 新增
  const maxId = servers.reduce((mx, s) => Math.max(mx, s.id), 0)
  const newServer: ServerConfig = {
    id: maxId + 1,
    name: `${srv.username}@${srv.host}:${srv.port}`,
    host: srv.host,
    port: srv.port,
    username: srv.username,
    password: srv.password,
    created_at: now,
    last_used: now
  }
  servers.push(newServer)
  store.set('servers', servers)
  return newServer
}

/** 获取所有服务器(按最后使用时间倒序) */
export function listServers(): ServerConfig[] {
  if (!store) throw new Error('存储未初始化')
  return store.get('servers', []).sort((a, b) => b.last_used - a.last_used)
}

/** 删除服务器 */
export function deleteServer(id: number): void {
  if (!store) throw new Error('存储未初始化')
  const servers = store.get('servers', []).filter((s) => s.id !== id)
  store.set('servers', servers)
}

/** 关闭(无操作,electron-store 自动持久化) */
export function closeDatabase(): void {
  store = null
}
