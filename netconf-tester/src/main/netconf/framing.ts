/**
 * NETCONF 消息分帧
 *
 * NETCONF 有两种分帧方式:
 * - EOM (End-of-Message): base:1.0,消息以 ]]>]]= 结尾
 *   注意:规范里是 ]]>]]>,但实际字符序列见 RFC 6242。
 *   标准的 base:1.0 结束符是字符序列: ]  ]  >  ]  ]  >
 * - Chunk-frame: base:1.1,用 \n#<长度>\n<数据>\n##\n 分块
 *
 * notconf (Netopeer2) 同时支持 base:1.0 和 base:1.1。
 * 握手阶段(<hello>)用 EOM,握手后我们协商用 base:1.1。
 * 为简化实现,本工具全程使用 EOM (base:1.0) 分帧 —— 服务器都支持。
 */

/** base:1.0 消息结束符 */
export const END_OF_MESSAGE = ']]>]]>'

/**
 * EOM 分帧缓冲区:累积接收的数据,按结束符切分出完整消息
 */
export class EomFramer {
  private buffer = ''

  /** 喂入新数据,返回切出的完整消息数组(不含结束符) */
  push(chunk: Buffer | string): string[] {
    this.buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8')

    const messages: string[] = []
    const separator = Buffer.from(END_OF_MESSAGE, 'utf8').toString('utf8')
    let idx: number

    while ((idx = this.buffer.indexOf(separator)) !== -1) {
      const msg = this.buffer.slice(0, idx)
      this.buffer = this.buffer.slice(idx + separator.length)
      const trimmed = msg.trim()
      if (trimmed) {
        messages.push(trimmed)
      }
    }
    return messages
  }

  /** 包装一条消息,加上结束符,准备发送 */
  static frame(message: string): string {
    return message + END_OF_MESSAGE
  }

  reset(): void {
    this.buffer = ''
  }
}
