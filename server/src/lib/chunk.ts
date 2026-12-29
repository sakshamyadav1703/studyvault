const SIZE = 1500
const OVERLAP = 200

// overlapping pieces, so a sentence cut at one edge is whole in the next
export function chunk(title: string, text: string) {
  const pieces = [text.slice(0, SIZE)]
  for (let at = SIZE - OVERLAP; at + OVERLAP < text.length; at += SIZE - OVERLAP) {
    pieces.push(`title: ${title} | text: ${text.slice(at, at + SIZE)}`)
  }
  return pieces
}
