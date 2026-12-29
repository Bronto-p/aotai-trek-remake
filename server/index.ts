import { makeServer } from './app.ts'

const host = process.env.TREK_HOST || '127.0.0.1'
const port = Number(process.env.TREK_PORT || 8791)
const origins = process.env.TREK_ORIGINS?.split(',').map(s => s.trim()).filter(Boolean)
if (!['127.0.0.1', '::1', 'localhost'].includes(host) && !origins?.length)
  throw new Error('非本机监听必须设置 TREK_ORIGINS')
const service = makeServer({ origins })
service.http.listen(port, host, () => console.log(`山队服务 ws://${host}:${port}/trek`))
for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.once(sig, () => { void service.close() })
