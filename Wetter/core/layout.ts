/**
 * Welches Layout ein Widget zeigt. Das mittlere Widget hat eines, das kleine
 * zwei: 3 + 3 (Stunden und Tage) oder die Temperaturkurve. Den Standard für
 * kleine Widgets wählt man in der App; das Parameter-Feld eines einzelnen
 * Widgets überschreibt ihn.
 */

export type Layout = "medium" | "small-grid" | "small-curve"

export type SmallLayout = "grid" | "curve"

/** Layout für Widget-Größe, Parameter und App-Einstellung; null, wenn es die Größe nicht gibt */
export function resolveLayout(family: string, parameter: string, standard: SmallLayout): Layout | null {
  if (family === "systemMedium") return "medium"
  if (family !== "systemSmall") return null
  return (smallLayoutFromParameter(parameter) ?? standard) === "curve" ? "small-curve" : "small-grid"
}

/**
 * Parameter-Feld: "kurve" oder "raster" bzw. "3+3", sonst null (dann gilt
 * die App-Einstellung). Groß- und Kleinschreibung, Leerzeichen und die
 * Anführungszeichen, die die Vorschau der App mitschickt, zählen nicht.
 */
export function smallLayoutFromParameter(parameter: string): SmallLayout | null {
  const value = parameter
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/\s+/g, "")
    .toLowerCase()
  if (value === "kurve") return "curve"
  if (value === "raster" || value === "3+3") return "grid"
  return null
}
