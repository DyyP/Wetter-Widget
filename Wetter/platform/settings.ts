/** Einstellungen aus der App, die auch das Widget liest. */

import type { SmallLayout } from "../core/layout"
import { readJson, sharedDirectory, writeJson } from "./storage"

export interface Settings {
  /** Standard-Layout für kleine Widgets; das Parameter-Feld eines Widgets überschreibt es */
  smallLayout: SmallLayout
}

const FILE = `${sharedDirectory}/settings.json`
const DEFAULTS: Settings = { smallLayout: "grid" }

export async function loadSettings(): Promise<Settings> {
  const stored = await readJson<Partial<Settings>>(FILE)
  return { smallLayout: stored?.smallLayout === "curve" ? "curve" : DEFAULTS.smallLayout }
}

export const saveSettings = (settings: Settings) => writeJson(FILE, settings)
