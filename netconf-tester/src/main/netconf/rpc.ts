/**
 * NETCONF RPC 模板生成器
 *
 * 每个函数返回 RPC 的内部内容(不含外层 <rpc> 标签),
 * 由 client.ts 包装成完整的 <rpc message-id="n">...</rpc>。
 */

/** 包装成完整 rpc,由 client 调用 */
export function wrapRpc(messageId: number, inner: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rpc message-id="${messageId}" xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
${inner}
</rpc>`
}

/** 客户端 hello,握手时发送 */
export function buildClientHello(capabilities: string[]): string {
  const caps = capabilities.map((c) => `    <capability>${c}</capability>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<hello xmlns="urn:ietf:params:xml:ns:netconf:base:1.0">
  <capabilities>
${caps}
  </capabilities>
</hello>`
}

// ============ 预设 RPC 内容 ============

/** <get-config> —— 取配置数据(默认 running) */
export function rpcGetConfig(source: 'running' | 'candidate' | 'startup' = 'running'): string {
  return `  <get-config>
    <source>
      <${source}/>
    </source>
  </get-config>`
}

/** <get> —— 取配置 + 状态数据 */
export function rpcGet(): string {
  return `  <get/>`
}

/** <get-schema> —— 取 YANG 模型定义 (RFC 6022) */
export function rpcGetSchema(identifier: string, version?: string, format?: string): string {
  let inner = `      <identifier>${identifier}</identifier>`
  if (version) inner += `\n      <version>${version}</version>`
  if (format) inner += `\n      <format>${format}</format>`
  return `  <get-schema xmlns="urn:ietf:params:xml:ns:yang:ietf-netconf-monitoring">
${inner}
  </get-schema>`
}

/** <lock> —— 锁定配置 datastore */
export function rpcLock(target: 'running' | 'candidate' | 'startup' = 'running'): string {
  return `  <lock>
    <target>
      <${target}/>
    </target>
  </lock>`
}

/** <unlock> —— 解锁 */
export function rpcUnlock(target: 'running' | 'candidate' | 'startup' = 'running'): string {
  return `  <unlock>
    <target>
      <${target}/>
    </target>
  </unlock>`
}

/** <kill-session> —— 关闭会话 */
export function rpcKillSession(sessionId: number): string {
  return `  <kill-session>
    <session-id>${sessionId}</session-id>
  </kill-session>`
}

/** <edit-config> 编辑配置的通用模板 */
export function rpcEditConfig(
  target: 'running' | 'candidate' = 'running',
  configXml: string,
  operation: 'merge' | 'replace' | 'none' = 'merge'
): string {
  return `  <edit-config>
    <target>
      <${target}/>
    </target>
    <default-operation>${operation}</default-operation>
    <config>
      ${configXml}
    </config>
  </edit-config>`
}

/** <create-subscription> 订阅通知 (RFC 5277) */
export function rpcCreateSubscription(stream?: string): string {
  const streamTag = stream ? `\n      <stream>${stream}</stream>` : ''
  return `  <create-subscription xmlns="urn:ietf:params:xml:ns:netconf:notification:1.0">${streamTag}
  </create-subscription>`
}
