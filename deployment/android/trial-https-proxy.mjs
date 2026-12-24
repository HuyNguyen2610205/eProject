import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { join } from 'node:path'

const certDir = join(process.env.LOCALAPPDATA, 'RootedTogether', 'android-trial')
const tls = {
  cert: readFileSync(join(certDir, 'localhost.pem')),
  key: readFileSync(join(certDir, 'localhost-key.pem')),
  minVersion: 'TLSv1.2',
}

createServer(tls, (incoming, outgoing) => {
  const path = incoming.url?.split('?')[0]
  if (!/^localhost(?::(?:443|5443))?$/i.test(incoming.headers.host ?? '') ||
      !(path === '/health' || path?.startsWith('/api/'))) {
    outgoing.writeHead(404).end()
    return
  }

  const headers = { ...incoming.headers, host: 'localhost:5169' }
  delete headers['forwarded']
  for (const name of Object.keys(headers)) {
    if (name.startsWith('x-forwarded-')) delete headers[name]
  }
  const gateway = request({ hostname: 'localhost', port: 5169, path: incoming.url, method: incoming.method, headers }, response => {
    const responseHeaders = { ...response.headers }
    if (responseHeaders['set-cookie']) {
      // The local Development Gateway receives HTTP behind this TLS terminator.
      responseHeaders['set-cookie'] = responseHeaders['set-cookie'].map(cookie =>
        /;\s*secure(?:;|$)/i.test(cookie) ? cookie : `${cookie}; Secure`
      )
    }
    outgoing.writeHead(response.statusCode ?? 502, responseHeaders)
    response.pipe(outgoing)
    console.log(`${incoming.method} ${path} ${response.statusCode}`)
  })
  gateway.setTimeout(30000, () => gateway.destroy())
  gateway.on('error', () => {
    if (outgoing.headersSent) outgoing.destroy()
    else outgoing.writeHead(502).end()
  })
  outgoing.on('close', () => gateway.destroy())
  incoming.pipe(gateway)
}).listen(5443, '127.0.0.1', () => console.log('Android trial TLS proxy listening on 127.0.0.1:5443'))
