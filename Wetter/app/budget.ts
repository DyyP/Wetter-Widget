/**
 * „Budget zurücksetzen“: vergisst die gezählten meteoblue-Abrufe, etwa nach
 * vielen Handabrufen beim Entwickeln. Das Budget schützt das
 * Jahreskontingent; wer oft zurücksetzt, braucht früher einen neuen Key.
 */

import { Widget } from "scripting"
import { METEOBLUE_PLAN, callsInBudget, resetBudget } from "../core/planner"
import { loadPlanner, savePlanner } from "../platform/cache"

export async function resetMeteoblueBudget(): Promise<void> {
  const counted = callsInBudget((await loadPlanner()).meteoblue, Date.now()).length
  const confirmed = await Dialog.confirm({
    title: "Budget zurücksetzen?",
    message:
      `Das Widget vergisst die ${counted} meteoblue-Abrufe der letzten ${METEOBLUE_PLAN.budgetDays} Tage ` +
      `und ruft wieder nach Plan ab. Das Budget schützt die 10 Mio. Credits pro Jahr: ` +
      `Wer oft zurücksetzt, braucht früher einen neuen Key.`,
    confirmLabel: "Zurücksetzen",
    cancelLabel: "Abbrechen",
  })
  if (!confirmed) return
  // Erst jetzt laden: Das Widget kann den Planer geschrieben haben, während der Dialog offen war
  const store = await loadPlanner()
  await savePlanner({ ...store, meteoblue: resetBudget(store.meteoblue) })
  Widget.reloadAll()
  await Dialog.alert({ title: "Zurückgesetzt", message: "Das Widget holt beim nächsten Durchlauf wieder Daten nach Plan." })
}
