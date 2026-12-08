/**
 * Hauptmenü in der App. Es erscheint einmal, nach der Aktion endet das Script.
 * Eine Schleife lässt sich in Scripting nicht zuverlässig schließen.
 */

import { Script } from "scripting"
import { resetMeteoblueBudget } from "./budget"
import { manageKeys } from "./keys"
import { refreshNow } from "./refreshNow"
import { showStatus } from "./status"
import { chooseSmallLayout, previewWidget } from "./widgets"

export async function runMenu(): Promise<void> {
  const actions: { label: string; run: () => Promise<void>; destructive?: boolean }[] = [
    { label: "Widget-Vorschau", run: previewWidget },
    { label: "Kleines Widget: Layout", run: chooseSmallLayout },
    { label: "Jetzt aktualisieren", run: refreshNow },
    { label: "Status anzeigen", run: showStatus },
    { label: "API-Keys einrichten", run: manageKeys },
    { label: "meteoblue-Budget zurücksetzen", run: resetMeteoblueBudget, destructive: true },
  ]
  const choice = await Dialog.actionSheet({
    title: `Wetter-Widget ${Script.metadata?.version ?? ""}`.trim(),
    cancelButton: false,
    actions: [...actions.map(({ label, destructive }) => ({ label, destructive: destructive === true })), { label: "Schließen" }],
  })
  await (choice === null ? undefined : actions[choice]?.run())
}
