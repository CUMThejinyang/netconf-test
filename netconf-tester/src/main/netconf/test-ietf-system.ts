/**
 * 测试 ietf-system 方式改密码(完全模拟 Java 代码的原始 XML)
 * 用法: npx tsx src/main/netconf/test-ietf-system.ts
 */
import { Client } from 'ssh2'

const EOM = ']]>]]>'
const conn = new Client()

conn.on('ready', () => {
  console.log('[1] SSH 连接成功,请求 netconf subsystem...')
  conn.subsys('netconf', (err, stream) => {
    if (err) { console.error('subsys 失败:', err.message); process.exit(1) }

    let buf = ''
    let helloDone = false

    stream.on('data', (data: Buffer) => {
      buf += data.toString('utf8')

      if (!helloDone) {
        const idx = buf.indexOf(EOM)
        if (idx !== -1) {
          helloDone = true
          buf = buf.slice(idx + EOM.length)
          console.log('[2] 收到 server hello')

          // 发 client hello
          const hello = `<?xml version="1.0" encoding="UTF-8"?><hello xmlns="urn:ietf:params:xml:ns:netconf:base:1.0"><capabilities><capability>urn:ietf:params:netconf:base:1.0</capability></capabilities></hello>${EOM}`
          stream.write(hello)

          // 发改密码 RPC(完全模拟 Java 代码)
          const messageId = 'test-ietf-system-001'
          const SEPARATOR = '\n'
          const rpc = '<?xml version="1.0" encoding="UTF-8"?>' + SEPARATOR +
            '<rpc xmlns="urn:ietf:params:xml:ns:netconf:base:1.0" message-id="' + messageId + '">' + SEPARATOR +
            ' <edit-config>' + SEPARATOR +
            ' <target>' + SEPARATOR +
            ' <running/>' + SEPARATOR +
            ' </target>' + SEPARATOR +
            ' <error-option>stop-on-error</error-option>' + SEPARATOR +
            ' <config>' + SEPARATOR +
            ' <system xmlns="urn:ietf:params:xml:ns:yang:ietf-system">' + SEPARATOR +
            ' <authentication>' + SEPARATOR +
            ' <user xmlns:ns0="urn:ietf:params:xml:ns:netconf:base:1.0" ns0:operation="merge">' + SEPARATOR +
            ' <name>admin</name>' + SEPARATOR +
            ' <password>$0$NewPass789</password>' + SEPARATOR +
            ' </user>' + SEPARATOR +
            ' </authentication>' + SEPARATOR +
            ' </system>' + SEPARATOR +
            ' </config>' + SEPARATOR +
            ' </edit-config>' + SEPARATOR +
            '</rpc>' + EOM

          console.log('[3] 发送 ietf-system 改密码 RPC...')
          stream.write(rpc)
        }
      } else {
        // 收响应
        const idx = buf.indexOf(EOM)
        if (idx !== -1) {
          const reply = buf.slice(0, idx)
          buf = buf.slice(idx + EOM.length)
          console.log('[4] 收到响应:')
          console.log(reply)

          if (reply.includes('<ok/>')) {
            console.log('\n✅ 改密码成功!密码已改为 NewPass789')
          } else if (reply.includes('rpc-error')) {
            console.log('\n❌ 改密码失败,服务器返回错误')
          }

          // 等 5 秒让同步脚本把密码同步到 netconf-server
          console.log('\n[5] 等 5 秒让同步脚本工作...')
          stream.end()
          conn.end()

          setTimeout(() => {
            console.log('[6] 用新密码 NewPass789 重连验证...')
            const conn2 = new Client()
            conn2.on('ready', () => {
              conn2.subsys('netconf', (err2, s2) => {
                if (err2) { console.log('❌ 新密码连接失败:', err2.message); return }
                console.log('✅✅✅ 新密码 NewPass789 SSH 连接成功!')
                console.log('    ietf-system 改密码 → 同步到 netconf-server → SSH 登录 链路通了')
                s2.end()
                conn2.end()
                process.exit(0)
              })
            })
            conn2.on('error', (e: Error) => {
              console.log('❌ 新密码连接失败:', e.message)
              console.log('    (同步脚本可能没生效)')
              process.exit(1)
            })
            conn2.connect({
              host: '127.0.0.1', port: 830,
              username: 'admin', password: 'NewPass789',
              readyTimeout: 10000
            })
          }, 5000)
        }
      }
    })
  })
})

conn.on('error', (err: Error) => console.error('SSH 错误:', err.message))

console.log('[0] 连接 127.0.0.1:830 admin/admin ...')
conn.connect({ host: '127.0.0.1', port: 830, username: 'admin', password: 'admin', readyTimeout: 10000 })
setTimeout(() => { console.log('[超时] 20秒'); process.exit(0) }, 20000)
