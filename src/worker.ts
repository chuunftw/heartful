import { validLetter, MAX_BYTES } from './letter'

function reply(data: unknown, status = 200) {
  return Response.json(data, {status, headers: {'Cache-Control':'no-store'}})
}

export default {
  async fetch(request: Request, { DB }: { DB: D1Database }) {
    const path = new URL(request.url).pathname.slice('/api'.length)
    const missing = () => reply({error:'Letter not found'}, 404)
    const locked = () => reply({error:'Method not allowed'}, 405)
    try {
      if (path === '/letters') {
        if (request.method !== 'POST') return locked()
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
          return reply({error:'Expected JSON'}, 415)
        if (Number(request.headers.get('content-length')) > MAX_BYTES)
          return reply({error:'Letter too large'}, 413)
        const reader = request.body?.getReader()
        const decoder = new TextDecoder()
        let size = 0, body = ''
        while (reader) {
          const chunk = await reader.read()
          if (chunk.done) break
          size += chunk.value.byteLength
          if (size > MAX_BYTES) {
            await reader.cancel()
            return reply({error:'Letter too large'}, 413)
          }
          body += decoder.decode(chunk.value, {stream:true})
        }
        let letter: unknown
        try { letter = JSON.parse(body + decoder.decode()) }
        catch { return reply({error:'Invalid JSON'}, 400) }
        if (!validLetter(letter)) return reply({error:'Invalid letter'}, 400)
        const slug = letter.dear.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'')
          .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'you'
        const url = '/dear-' + slug + '/' + crypto.randomUUID().replaceAll('-', '')
        await DB.prepare('INSERT INTO letters (path, snapshot) VALUES (?, ?)')
          .bind(url, JSON.stringify(letter)).run()
        return reply({path:url}, 201)
      }
      if (!/^\/dear-[a-z0-9-]+\/[0-9a-f]{32}$/.test(path)) return missing()
      if (request.method !== 'GET') return locked()
      const row = await DB.prepare('SELECT snapshot FROM letters WHERE path = ?')
        .bind(path).first<{snapshot:string}>()
      return row ? reply(JSON.parse(row.snapshot)) : missing()
    } catch {
      return reply({error:'Storage unavailable'}, 503)
    }
  }
}
