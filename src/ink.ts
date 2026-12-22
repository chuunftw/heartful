import { HEIGHT, WIDTH, type Point } from './letter'

export function setup(canvas: HTMLCanvasElement) {
  canvas.width = WIDTH * 2
  canvas.height = HEIGHT * 2
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  ctx.lineWidth = 2.6
  ctx.strokeStyle = ctx.fillStyle = '#273856'
  return ctx
}

export function segment(ctx: CanvasRenderingContext2D, previous: Point | undefined, [x,y]: Point) {
  ctx.beginPath()
  if (!previous) {
    ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  ctx.moveTo(previous[0], previous[1])
  ctx.lineTo(x, y)
  ctx.stroke()
}

export function paint(ctx: CanvasRenderingContext2D, strokes: Point[][]) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  for (const stroke of strokes) {
    stroke.forEach((point, i) => segment(ctx, stroke[i-1], point))
  }
}
