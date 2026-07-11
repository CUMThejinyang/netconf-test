/**
 * NetconfClient — NETCONF over SSH 客户端
 *
 * 基于 ssh2 库的 conn.subsys('netconf') 请求 netconf 子系统,
 * 在返回的 ClientChannel 上实现 NETCONF 协议:
 * 1. 接收 server <hello>,解析 sessionId + capabilities
 * 2. 回发 client <hello>,握手完成
 * 3. 发送 <rpc>,等待对应 message-id 的 <rpc-reply>
 *
 * 分帧使用 base:1.0 的 EOM (]]>]]>) 方式,服务器都支持。
 */

import { Client, type ClientChannel } from 'ssh2'
import { EomFramer, END_OF_MESSAGE } from './framing'
import { wrapRpc, buildClientHello } from './rpc'
import { XMLParser } from 'fast-xml-parser'

export interface ConnectOptions {
  host: string
  port: number
  username: string
  password: string
  /** 连接超时(ms),默认 15000 */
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

export type LogCallback = (entry: RpcLogEntry) => void
export type StatusCallback = (
  status: 'connected' | 'disconnected' | 'connecting' | 'error',
  info?: string
) => void

/**
 * 客户端宣告的能力
 *
 * ⚠️ 重要:只声明 base:1.0,不声明 base:1.1!
 * 因为本工具的分帧器只实现 EOM (]]>]]>) 分帧(1.0 方式)。
 * 如果声明 base:1.1,Netopeer2 握手后会切换到 chunk-frame 分帧,
 * 我们无法解析,服务器也会因收到 EOM 格式的 RPC 而超时关闭连接。
 */
const CLIENT_CAPABILITIES = [
  'urn:ietf:params:netconf:base:1.0',
  'urn:ietf:params:netconf:capability:writable-running:1.0',
  'urn:ietf:params:netconf:capability:candidate:1.0',
  'urn:ietf:params:netconf:capability:startup:1.0',
  'urn:ietf:params:netconf:capability:validate:1.1',
  'urn:ietf:params:netconf:capability:confirmed-commit:1.1',
  'urn:ietf:params:netconf:capability:url:1.0',
  'urn:ietf:params:netconf:capability:xpath:1.0',
  'urn:ietf:params:netconf:capability:notification:1.0',
  'urn:ietf:params:netconf:capability:interleave:1.0',
  'urn:ietf:params:netconf:capability:with-defaults:1.0',
  'urn:ietf:params:xml:ns:yang:ietf-netconf-monitoring'
]

export class NetconfClient {
  private conn: Client | null = null
  private stream: ClientChannel | null = null
  private framer = new EomFramer()
  private xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    removeNSPrefix: true
  })

  private sessionId: number | null = null
  private serverCapabilities: string[] = []
  private messageIdCounter = 0
  private pendingResolvers = new Map<
    number,
    { resolve: (v: string) => void; reject: (e: Error) => void }
  >()

  private logCallback: LogCallback | null = null
  private statusCallback: StatusCallback | null = null

  onLog(cb: LogCallback): void {
    this.logCallback = cb
  }

  onStatus(cb: StatusCallback): void {
    this.statusCallback = cb
  }

  private log(direction: 'send' | 'recv', message: string): void {
    this.logCallback?.({ timestamp: Date.now(), direction, message })
  }

  /**
   * 连接 NETCONF 服务器,完成 hello 握手
   */
  async connect(opts: ConnectOptions): Promise<HelloResult> {
    const timeout = opts.timeout ?? 15000
    this.statusCallback?.('connecting')

    return new Promise<HelloResult>((resolve, reject) => {
      const conn = new Client()
      this.conn = conn

      // 用对象包裹 settled,让所有回调都能读写同一个标志
      const state = { settled: false }
      const finish = (fn: () => void) => {
        if (state.settled) return
        state.settled = true
        clearTimeout(timer)
        fn()
      }

      const timer = setTimeout(() => {
        finish(() => {
          this.cleanup()
          this.statusCallback?.('error', '连接超时')
          reject(new Error(`连接超时 (${timeout}ms)`))
        })
      }, timeout)

      conn.on('ready', () => {
        // ★ 关键:用 subsys 请求 netconf 子系统
        conn.subsys('netconf', (err: Error, stream: ClientChannel) => {
          if (err) {
            finish(() => {
              this.cleanup()
              this.statusCallback?.('error', err.message)
              reject(new Error(`请求 netconf 子系统失败: ${err.message}`))
            })
            return
          }
          this.onStreamReady(stream, timer, state, resolve, reject)
        })
      })

      conn.on('error', (err: Error) => {
        finish(() => {
          this.cleanup()
          this.statusCallback?.('error', err.message)
          reject(new Error(`SSH 错误: ${err.message}`))
        })
      })

      conn.on('close', () => {
        this.statusCallback?.('disconnected')
      })

      conn.connect({
        host: opts.host,
        port: opts.port,
        username: opts.username,
        password: opts.password,
        readyTimeout: timeout,
        algorithms: {
          serverHostKey: [
            'ssh-ed25519',
            'ecdsa-sha2-nistp256',
            'ecdsa-sha2-nistp384',
            'ecdsa-sha2-nistp521',
            'rsa-sha2-512',
            'rsa-sha2-256',
            'ssh-rsa'
          ]
        }
      })
    })
  }

  private onStreamReady(
    stream: ClientChannel,
    timer: NodeJS.Timeout,
    state: { settled: boolean },
    resolve: (v: HelloResult) => void,
    reject: (e: Error) => void
  ): void {
    this.stream = stream
    this.framer.reset()
    let helloReceived = false

    stream.on('data', (data: Buffer) => {
      const messages = this.framer.push(data)
      for (const msg of messages) {
        this.log('recv', msg)

        if (!helloReceived) {
          helloReceived = true
          const hello = this.parseHello(msg)
          if (hello) {
            this.sessionId = hello.sessionId
            this.serverCapabilities = hello.capabilities
            // 发送客户端 hello
            const clientHello = buildClientHello(CLIENT_CAPABILITIES)
            stream.write(clientHello + END_OF_MESSAGE)
            this.log('send', clientHello)

            if (!state.settled) {
              state.settled = true
              clearTimeout(timer)
              this.statusCallback?.('connected')
              resolve(hello)
            }
          } else {
            if (!state.settled) {
              state.settled = true
              clearTimeout(timer)
              this.statusCallback?.('error', '无法解析 server hello')
              reject(new Error('无法解析服务器 hello 消息'))
            }
          }
        } else {
          // rpc-reply / notification,按 message-id 分发
          this.handleMessage(msg)
        }
      }
    })

    stream.on('close', () => {
      this.statusCallback?.('disconnected')
      this.rejectAllPending('连接已关闭')
    })

    stream.on('error', (err: Error) => {
      if (!state.settled) {
        state.settled = true
        clearTimeout(timer)
        this.statusCallback?.('error', err.message)
        reject(new Error(`Stream 错误: ${err.message}`))
      }
    })
  }

  /** 解析 <hello>,提取 session-id 和 capabilities */
  private parseHello(xml: string): HelloResult | null {
    try {
      const obj = this.xmlParser.parse(xml) as any
      const hello = obj.hello
      if (!hello) return null

      const caps = hello.capabilities?.capability
      const capArray: string[] = Array.isArray(caps) ? caps : caps ? [caps] : []

      // session-id
      let sessionId = Number(hello['session-id'] ?? 0) || 0
      if (!sessionId) {
        const m = xml.match(/<session-id[^>]*>(\d+)<\/session-id>/)
        if (m) sessionId = Number(m[1])
      }

      return {
        sessionId,
        capabilities: capArray.filter((c: any) => typeof c === 'string')
      }
    } catch {
      return null
    }
  }

  /** 处理握手后的消息:rpc-reply / notification */
  private handleMessage(xml: string): void {
    const match = xml.match(/message-id=["'](\d+)["']/)
    if (match) {
      const msgId = Number(match[1])
      const pending = this.pendingResolvers.get(msgId)
      if (pending) {
        this.pendingResolvers.delete(msgId)
        pending.resolve(xml)
        return
      }
    }
    // 无匹配 pending,可能是 notification,忽略
  }

  private rejectAllPending(reason: string): void {
    for (const [, p] of this.pendingResolvers) {
      p.reject(new Error(reason))
    }
    this.pendingResolvers.clear()
  }

  /**
   * 发送一条 RPC,返回 { request, response }
   * - request:实际发送的完整 XML(含 <rpc message-id="n"> 外壳)
   * - response:服务器返回的 <rpc-reply> XML
   *
   * @param innerRpc RPC 的内部内容(不含 <rpc> 外壳),或完整 XML
   */
  async sendRpc(
    innerRpc: string,
    timeout = 30000
  ): Promise<{ request: string; response: string }> {
    if (!this.stream) {
      throw new Error('未连接(stream 为空)')
    }

    const messageId = ++this.messageIdCounter

    // 如果传入的已经是完整 <rpc>...</rpc>,直接用;否则包装
    const isFullRpc = innerRpc.trim().startsWith('<rpc')
    const fullRpc = isFullRpc ? innerRpc : wrapRpc(messageId, innerRpc)

    return new Promise<{ request: string; response: string }>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingResolvers.delete(messageId)
        reject(new Error(`RPC 超时 (${timeout}ms),message-id=${messageId}`))
      }, timeout)

      this.pendingResolvers.set(messageId, {
        resolve: (v) => {
          clearTimeout(timer)
          resolve({ request: fullRpc, response: v })
        },
        reject: (e) => {
          clearTimeout(timer)
          reject(e)
        }
      })

      this.stream!.write(fullRpc + END_OF_MESSAGE)
      this.log('send', fullRpc)
    })
  }

  getServerCapabilities(): string[] {
    return [...this.serverCapabilities]
  }

  getSessionId(): number | null {
    return this.sessionId
  }

  isConnected(): boolean {
    return this.stream !== null
  }

  /** 断开连接 */
  disconnect(): void {
    this.cleanup()
    this.statusCallback?.('disconnected')
  }

  private cleanup(): void {
    this.rejectAllPending('连接关闭')
    try {
      this.stream?.end?.()
      this.stream?.close?.()
    } catch {
      /* ignore */
    }
    try {
      this.conn?.end()
    } catch {
      /* ignore */
    }
    this.stream = null
    this.conn = null
    this.framer.reset()
  }
}
