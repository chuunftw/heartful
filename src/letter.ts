export type Point = [x: number, y: number, ms: number]
export type Letter = { version: 1; dear: string; from: string; strokes: Point[][] }
export const WIDTH = 720
export const HEIGHT = 1440
export const MAX_BYTES = 1_000_000

function validName(value: unknown) {
  return typeof value === 'string' && value.length <= 60 && !!value.trim()
}

export function validLetter(value: unknown): value is Letter {
  if (!value || typeof value !== 'object') return false
  const {version, dear, from, strokes} = value as Partial<Letter>
  if (version !== 1 || !validName(dear) || !validName(from) ||
      !Array.isArray(strokes) || !strokes.length || Object.keys(value).length !== 4) return false

  let last = -1
  for (const stroke of strokes) {
    if (!Array.isArray(stroke) || !stroke.length) return false
    for (const point of stroke) {
      if (!Array.isArray(point) || point.length !== 3) return false
      const [x,y,t] = point
      if (!Number.isFinite(x) || x < 0 || x > WIDTH ||
          !Number.isFinite(y) || y < 0 || y > HEIGHT ||
          !Number.isSafeInteger(t) || (last < 0 ? t !== 0 : t < last) || t > 3600000) return false
      last = t
    }
  }
  return true
}
