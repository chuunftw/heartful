import { paint, segment, setup } from './ink'
import { validLetter, type Letter } from './letter'

export async function reader(root: HTMLElement): Promise<void> {
  const notice = document.createElement('p')
  notice.className = 'notice'
  notice.setAttribute('role', 'status')
  notice.textContent = 'Opening letter…'
  root.replaceChildren(notice)

  let letter: Letter
  try {
    const response = await fetch('/api' + location.pathname)
    if (response.status === 404) {
      notice.textContent = 'This letter link is invalid or the letter is unavailable.'
      return
    }
    if (!response.ok) throw new Error('Letter request failed')
    const data: unknown = await response.json()
    if (!validLetter(data)) throw new Error('Invalid letter data')
    letter = data
  } catch {
    notice.classList.add('error')
    notice.textContent = 'Could not open the letter. Please try again.'
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Try again'
    retry.addEventListener('click', () => void reader(root))
    root.append(retry)
    return
  }

  const toolbar = document.createElement('div')
  toolbar.className = 'toolbar'
  const playButton = document.createElement('button')
  const replayButton = document.createElement('button')
  const showAllButton = document.createElement('button')
  playButton.type = replayButton.type = showAllButton.type = 'button'
  playButton.className = 'primary'
  playButton.textContent = 'Play'
  replayButton.textContent = 'Replay'
  showAllButton.textContent = 'Show all'
  toolbar.append(playButton, replayButton, showAllButton)

  const paper = document.createElement('article')
  paper.className = 'paper'
  const dear = document.createElement('div')
  dear.textContent = 'Dear ' + letter.dear
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Handwritten message')
  const from = document.createElement('div')
  from.textContent = 'From ' + letter.from
  paper.append(dear, canvas, from)
  root.replaceChildren(toolbar, paper)

  const ctx = setup(canvas)
  const { strokes } = letter
  let strokeIndex = 0
  let pointIndex = 0
  let elapsed = 0
  let startedAt = 0
  let frame: number | undefined

  function pause() {
    if (frame === undefined) return
    cancelAnimationFrame(frame)
    frame = undefined
    playButton.textContent = 'Play'
  }

  function draw(now: number) {
    elapsed = Math.max(elapsed, now - startedAt)
    while (strokeIndex < strokes.length) {
      const stroke = strokes[strokeIndex]
      const point = stroke[pointIndex]
      if (point[2] > elapsed) break
      segment(ctx, stroke[pointIndex - 1], point)
      pointIndex++
      if (pointIndex === stroke.length) {
        strokeIndex++
        pointIndex = 0
      }
    }

    if (strokeIndex < strokes.length) {
      frame = requestAnimationFrame(draw)
    } else {
      pause()
    }
  }

  function restart() {
    paint(ctx, [])
    strokeIndex = 0
    pointIndex = 0
    elapsed = 0
  }

  function play() {
    if (frame !== undefined || document.hidden) return
    if (strokeIndex === strokes.length) restart()
    startedAt = performance.now() - elapsed
    playButton.textContent = 'Pause'
    frame = requestAnimationFrame(draw)
  }

  playButton.addEventListener('click', () => frame === undefined ? play() : pause())
  replayButton.addEventListener('click', () => {
    pause()
    restart()
    play()
  })
  showAllButton.addEventListener('click', () => {
    pause()
    paint(ctx, strokes)
    strokeIndex = strokes.length
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  play()
}
