/** Einstellungen aus der App, die auch das Widget liest. */

import type { SmallLayout } from "../core/layout"
import { readJson, sharedDirectory, writeJson } from "./storage"

export interface Settings {
  /** Standard-Layout für kleine Widgets; das Parameter-Feld eines Widgets überschreibt es */
  smallLayout: SmallLayout
}

const FILE = `${sharedDirectory}/settings.json`
/** Ohne Einstellung zeigt das kleine Widget die Kurve */
const DEFAULTS: Settings = { smallLayout: "curve" }

export async function loadSettings(): Promise<Settings> {
  const stored = await readJson<Partial<Settings>>(FILE)
  const smallLayout = stored?.smallLayout === "grid" || stored?.smallLayout === "curve" ? stored.smallLayout : DEFAULTS.smallLayout
  return { smallLayout }
}

export const saveSettings = (settings: Settings) => writeJson(FILE, settings)
