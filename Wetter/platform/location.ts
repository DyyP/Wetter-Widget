/** Standort mit Kilometer-Genauigkeit (reicht für eine Punktvorhersage und spart Akku) und Ortsname. */

import { placeName, roundCoordinates, type Coordinates } from "../core/geo"

/** Aktueller Ort, gerundet. null, wenn die Ortung scheitert oder länger als `timeoutMs` dauert. */
export async function currentCoordinates(timeoutMs: number): Promise<Coordinates | null> {
  const locate = async (): Promise<Coordinates | null> => {
    try {
      await Location.setAccuracy("kilometer")
      const location = await Location.requestCurrent()
      return location === null ? null : roundCoordinates({ lat: location.latitude, lon: location.longitude })
    } catch {
      return null
    }
  }
  return within(locate(), timeoutMs)
}

/** Ob iOS dem Widget Standortabfragen erlaubt */
export function widgetLocationAllowed(): boolean {
  try {
    return Location.isAuthorizedForWidgetUpdates
  } catch {
    return false
  }
}

/**
 * Stadtname zu Koordinaten, auf Deutsch. Wirft, wenn iOS keinen liefert:
 * keine Antwort in `timeoutMs`, Abfragelimit von Apple erreicht oder kein Name bekannt.
 */
export async function lookupPlaceName(place: Coordinates, timeoutMs: number): Promise<string> {
  const placemarks = await within(Location.reverseGeocode({ latitude: place.lat, longitude: place.lon, locale: "de-DE" }), timeoutMs)
  const name = placeName(placemarks?.[0])
  if (name === null) throw new Error(placemarks === null ? "Ortsname: keine Antwort von iOS" : "Ortsname: iOS kennt keinen")
  return name
}

/** Wartet höchstens `timeoutMs` auf `promise`, danach null. */
async function within<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  let timer: number | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}
