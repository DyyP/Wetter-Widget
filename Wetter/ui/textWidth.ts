/**
 * Textbreite schätzen. Im Widget lässt sich Text nicht messen, und Scripting
 * kennt kein ViewThatFits, das die längste passende Fassung selbst wählt.
 * Die Zeichenbreiten sind die von Inter Bold in em (im Browser gemessen,
 * 12/2026). Inter ist der iOS-Systemschrift SF Pro sehr ähnlich; 5 % Puffer
 * decken die Unterschiede ab.
 */

const BOLD_EM: Readonly<Record<string, number>> = {
  A: 0.747, B: 0.662, C: 0.74, D: 0.722, E: 0.607, F: 0.587, G: 0.75, H: 0.747, I: 0.281, J: 0.584, K: 0.719,
  L: 0.565, M: 0.932, N: 0.762, O: 0.771, P: 0.648, Q: 0.777, R: 0.657, S: 0.655, T: 0.667, U: 0.732, V: 0.747,
  W: 1.038, X: 0.738, Y: 0.731, Z: 0.664, Ä: 0.747, Ö: 0.771, Ü: 0.732,
  a: 0.581, b: 0.63, c: 0.588, d: 0.63, e: 0.596, f: 0.398, g: 0.632, h: 0.623, i: 0.271, j: 0.271, k: 0.58,
  l: 0.271, m: 0.913, n: 0.623, o: 0.613, p: 0.63, q: 0.63, r: 0.407, s: 0.56, t: 0.366, u: 0.623, v: 0.6,
  w: 0.85, x: 0.58, y: 0.602, z: 0.573, ä: 0.581, ö: 0.613, ü: 0.623, ß: 0.657,
  "0": 0.674, "1": 0.431, "2": 0.63, "3": 0.646, "4": 0.676, "5": 0.639, "6": 0.649, "7": 0.582, "8": 0.651, "9": 0.649,
  " ": 0.237, ".": 0.334, ",": 0.334, ":": 0.334, "-": 0.468, "–": 0.5, "·": 0.334, "/": 0.388, "(": 0.377, ")": 0.377,
  "+": 0.679, "'": 0.339,
}
/** Für Zeichen außerhalb der Tabelle: eher breit schätzen */
const UNKNOWN_EM = 0.8
const RESERVE = 1.05

/** Geschätzte Breite in pt für fetten Text in `fontSize` pt */
export function estimateBoldWidth(text: string, fontSize: number): number {
  let em = 0
  for (const char of text) em += BOLD_EM[char] ?? UNKNOWN_EM
  return em * fontSize * RESERVE
}

/** Erste Fassung, die in `maxWidth` passt, sonst die kürzeste */
export function fittingText(variants: readonly string[], fontSize: number, maxWidth: number): string {
  return variants.find((text) => estimateBoldWidth(text, fontSize) <= maxWidth) ?? variants[variants.length - 1] ?? ""
}
