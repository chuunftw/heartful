import { paint, segment, setup } from './ink'
import { HEIGHT, MAX_BYTES, validLetter, WIDTH } from './letter'
import type { Letter, Point } from './letter'

export function writer(root: HTMLElement): void {
  const strokes: Point[][] = []
  const undone: Point[][] = []
  let dear = ''
  let from = ''
  let origin = 0

  function edit() {
    window.scrollTo(0,0)
    root.innerHTML = `
      <div class="toolbar">
        <button type="button" data-undo>Undo</button>
        <button type="button" data-redo>Redo</button>
        <button type="button" class="primary" data-proof>Proofread</button>
      </div>
      <p class="error" role="alert"></p>
      <p class="notice">Write with Apple Pencil or a mouse. Scroll along the paper edges.</p>
      <article class="paper">
        <label>Dear <input maxlength="60" placeholder="Name"></label>
        <canvas aria-label="Handwriting area" style="touch-action: none"></canvas>
        <label>From <input maxlength="60" placeholder="Name"></label>
      </article>`

    const [dearInput, fromInput] = root.querySelectorAll('input')
    dearInput.value = dear
    fromInput.value = from
    const undo = root.querySelector<HTMLButtonElement>('[data-undo]')!
    const redo = root.querySelector<HTMLButtonElement>('[data-redo]')!
    const proof = root.querySelector<HTMLButtonElement>('[data-proof]')!
    const error = root.querySelector<HTMLElement>('.error')!
    const canvas = root.querySelector('canvas')!
    const context = setup(canvas)
    let pointer: number | undefined
    let stroke: Point[] = []

    function updateButtons() {
      undo.disabled = pointer !== undefined || !strokes.length
      redo.disabled = pointer !== undefined || !undone.length
      proof.disabled = pointer !== undefined
    }

    function draw(event: PointerEvent) {
      const bounds = canvas.getBoundingClientRect()
      const previous = stroke[stroke.length - 1]
      const x = Math.round(Math.max(0, Math.min(WIDTH, (event.clientX - bounds.left) * WIDTH / bounds.width)))
      const y = Math.round(Math.max(0, Math.min(HEIGHT, (event.clientY - bounds.top) * HEIGHT / bounds.height)))
      if (x === previous?.[0] && y === previous[1]) return
      const ms = Math.min(3_600_000, Math.max(previous?.[2] ?? 0, Math.round(event.timeStamp - origin)))
      const point: Point = [x, y, ms]
      stroke.push(point)
      segment(context, previous, point)
    }

    canvas.addEventListener('pointerdown', event => {
      if (pointer !== undefined || event.button !== 0 || !['pen', 'mouse'].includes(event.pointerType)) return
      event.preventDefault()
      if (!strokes.length) origin = event.timeStamp
      pointer = event.pointerId
      canvas.setPointerCapture(pointer)
      draw(event)
      updateButtons()
    })
    canvas.addEventListener('pointermove', event => {
      if (pointer !== event.pointerId) return
      const samples = event.getCoalescedEvents?.()
      if (samples?.length) samples.forEach(draw)
      else draw(event)
    })
    function finish(event: PointerEvent) {
      if (pointer !== event.pointerId) return
      if (event.type === 'pointerup') draw(event)
      strokes.push(stroke)
      undone.length = 0
      stroke = []
      pointer = undefined
      error.textContent = ''
      updateButtons()
    }
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointercancel', finish)
    canvas.addEventListener('lostpointercapture', finish)

    undo.onclick = () => {
      undone.push(strokes.pop()!)
      paint(context, strokes)
      updateButtons()
    }
    redo.onclick = () => {
      strokes.push(undone.pop()!)
      paint(context, strokes)
      updateButtons()
    }
    proof.onclick = () => {
      dear = dearInput.value.trim()
      from = fromInput.value.trim()
      const letter: Letter = { version: 1, dear, from, strokes }
      if (!validLetter(letter)) {
        window.scrollTo(0,0)
        error.textContent = 'Enter both names and write something on the page.'
        return
      }
      const body = JSON.stringify(letter)
      if (new TextEncoder().encode(body).length > MAX_BYTES) {
        window.scrollTo(0,0)
        error.textContent = 'This letter is too large. Undo some handwriting before sharing.'
        return
      }
      proofread(body)
    }
    paint(context, strokes)
    updateButtons()
  }

  function proofread(body: string) {
    window.scrollTo(0,0)
    root.innerHTML = `
      <div class="toolbar">
        <button type="button" data-back>Back to edit</button>
        <button type="button" class="primary" data-send>Send and lock</button>
      </div>
      <p class="error" role="alert"></p>

      <p class="notice">The recipient’s name appears in the URL. Anyone with the link can open this letter. Sending locks it against edits.</p>
      <article class="paper">
        <p data-dear></p>
        <canvas aria-label="Handwritten letter preview"></canvas>
        <p data-from></p>
      </article>`
    root.querySelector('[data-dear]')!.textContent = `Dear ${dear}`
    root.querySelector('[data-from]')!.textContent = `From ${from}`
    paint(setup(root.querySelector('canvas')!), strokes)
    const back = root.querySelector<HTMLButtonElement>('[data-back]')!
    const send = root.querySelector<HTMLButtonElement>('[data-send]')!
    const error = root.querySelector<HTMLElement>('.error')!
    back.onclick = edit
    send.onclick = async () => {
      send.disabled = true
      back.disabled = true
      error.textContent = ''
      try {
        const response = await fetch('/api/letters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        })
        if (!response.ok) throw new Error('Send failed')
        const { path } = await response.json() as { path?: unknown }
        if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
          throw new Error('Invalid share path')
        }
        const link = new URL(path, location.origin)
        if (link.origin !== location.origin) throw new Error('Invalid share origin')
        share(link.href)
      } catch {
        window.scrollTo(0,0)
        error.textContent = 'Could not create a share link. Your draft is still here.'
        back.disabled = false
        send.disabled = false
      }
    }
  }

  function share(url: string) {
    window.scrollTo(0,0)
    root.innerHTML = `
      <section class="share">
        <h1>Your letter is ready</h1>
        <label>Share link <input readonly></label>
        <button type="button" class="primary">Copy link</button>
        <a>Open letter</a>
        <p class="notice" role="status"></p>
      </section>`
    const input = root.querySelector('input')!
    const notice = root.querySelector<HTMLElement>('.notice')!
    input.value = url
    root.querySelector('a')!.href = url
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    const localMessage = local ? 'This local link only opens on this device. ' : ''
    notice.textContent = localMessage
    root.querySelector('button')!.onclick = async () => {
      try {
        await navigator.clipboard.writeText(url)
        notice.textContent = `${localMessage}Link copied.`
      } catch {
        input.focus()
        input.select()
        notice.textContent = `${localMessage}Copy the selected link.`
      }
    }
  }

  edit()
}
