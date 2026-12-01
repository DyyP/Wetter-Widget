/** Status in der App: Keys, Abrufe mit letztem Fehler, Budget und der letzte Widget-Durchlauf. */

import { formatRelativeDay, maskSecret } from "../core/format"
import {
  METEOBLUE_PLAN,
  budgetFreeAt,
  callsInBudget,
  meteoblueKeyRejected,
  type BilledCall,
  type CallReason,
  type SourceState,
} from "../core/planner"
import { loadPlanner, loadWidgetRun } from "../platform/cache"
import { readSecret } from "../platform/secrets"

export async function showStatus(): Promise<void> {
  const now = Date.now()
  const [store, run] = await Promise.all([loadPlanner(), loadWidgetRun()])
  const calls = callsInBudget(store.meteoblue, now)
  const freeAt = budgetFreeAt(store.meteoblue, now)

  const lines = [
    `meteoblue-Key: ${maskSecret(readSecret("meteoblue"))}`,
    `Sunsethue-Key: ${maskSecret(readSecret("sunsethue"))}`,
    "",
    `meteoblue: ${sourceLine(store.meteoblue, now)}`,
    ...(meteoblueKeyRejected(store.meteoblue)
      ? ["→ Key ungültig, abgelaufen oder ohne Credits. Der kostenlose Zugang gilt ein Jahr ab Aktivierung."]
      : []),
    `Abrufe in ${METEOBLUE_PLAN.budgetDays} Tagen: ${calls.length} von ${METEOBLUE_PLAN.budgetCalls}${byReason(calls)}`,
    ...(freeAt === null ? [] : [`→ Budget erschöpft, planmäßige Abrufe wieder ab ${formatRelativeDay(freeAt, now)}`]),
    `Sunsethue: ${sourceLine(store.sunsethue, now)}`,
    `DWD-Warnungen: ${sourceLine(store.warnings, now)}`,
    `Ortsname ${store.place.name ?? "unbekannt"}: ${sourceLine(store.place, now)}`,
    "",
    run === null ? "Widget: noch kein Durchlauf" : `Widget ${formatRelativeDay(run.time, now)}: ${run.result}`,
    ...(run?.error == null ? [] : [`Abruf abgebrochen: ${run.error}`]),
  ]
  await Dialog.alert({ title: "Status", message: lines.join("\n") })
}

function sourceLine(state: SourceState, now: number): string {
  const success = state.lastSuccess === null ? "noch nie abgerufen" : `zuletzt ${formatRelativeDay(state.lastSuccess, now)}`
  if (state.lastError === null || state.lastAttempt === null) return success
  return `${success}, Versuch ${formatRelativeDay(state.lastAttempt, now)} fehlgeschlagen: ${state.lastError}`
}

const REASON_LABELS: Record<CallReason, string> = {
  slot: "geplant",
  manual: "von Hand",
  tap: "Antippen",
  moved: "Ortswechsel",
  "no-data": "ohne Daten",
}

/** " (21 geplant, 6 von Hand)", häufigster Anlass zuerst */
function byReason(calls: BilledCall[]): string {
  const counts = new Map<string, number>()
  for (const call of calls) {
    const label = call.reason === null ? "ohne Angabe" : REASON_LABELS[call.reason]
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  if (counts.size === 0) return ""
  const parts = [...counts].sort((a, b) => b[1] - a[1]).map(([label, count]) => `${count} ${label}`)
  return ` (${parts.join(", ")})`
}
