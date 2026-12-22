# Wetter-Widget

Mittleres und kleines Home-Bildschirm-Widget für die iOS-App [Scripting](https://apps.apple.com/app/id6479691128).
Es zeigt Wetterdaten von [meteoblue](https://www.meteoblue.com) mit den offiziellen meteoblue-Icons,
die Sonnenuntergangs-Qualität von [Sunsethue](https://sunsethue.com) und amtliche DWD-Unwetterwarnungen.

| Meilenstein | Inhalt | Status |
|---|---|---|
| M1 | Projektgerüst, Keys im Schlüsselbund, Kostenmessung | erledigt |
| M2 | Widget im bisherigen Look mit Abruf-Planer, Sonnen-Slot und DWD-Warnungen | erledigt (0.2.7) |
| M3 | Look-Feinschliff: Strich, Hintergrund, Regenzeilen nur bei Bedarf, volle Breite, Antippen aktualisiert | erledigt (0.2.9) |
| M4 | Langzeitbetrieb: Code-Review, Budget auch bei Fehlern sicher, Hinweis bei abgelaufenem Key, Reisen ins Ausland | erledigt (1.0.0) |
| M5 | Header mit Ort und Datenstand, Icons passen sich der Höhe an | erledigt (1.1.0) |
| M6 | Feinschliff: Höchst/Tiefst in Farbe, Sonne in der Header-Mitte, größere Icons | erledigt (1.2.0) |
| M7 | Budget über 30 Tage mit Anlass je Abruf, Budget zurücksetzen im Menü | erledigt (1.3.0) |
| M8 | Warnzeile: Text hat Vorrang vor dem Strich, lange Warnungen in passender Kurzfassung | erledigt (1.4.0) |
| M9 | Kleines Widget: 3 + 3 und Temperaturkurve, Layout per App-Einstellung oder Parameter | erledigt (1.5.0) |
| M10 | Kurve über 12 Stunden, Warnungen im kleinen Widget ultrakurz, ohne „VORABINFORMATION“ | erledigt (1.6.0) |
| M11 | Kurve als Standard im kleinen Widget, Werte einmal pro Änderung | erledigt (1.7.0) |
| M12 | Tages-Codes 20–25 (z. B. Gewitterlagen) statt verschwundener Tage, unbekannte Codes ohne Lücke | erledigt (1.7.1) |
| M13 | Gelber Punkt bei DWD und Sunsethue erst bei längerem Ausfall | erledigt (1.7.2) |

## Was das mittlere Widget zeigt

- **Header:** links die erkannte Stadt mit Pfeil, in der Mitte das nächste Sonnenereignis, rechts ein Farbpunkt mit dem Datenstand.
  - Mitte: nachts der Sonnenaufgang, vormittags der Sonnenuntergang, z. B. „07:52 · 64%“ mit Symbol und Prozent in der Qualitätsfarbe. Steht das Ereignis schon als Sonnen-Slot in der Zeitleiste, bleibt die Mitte frei.
  - Pfeil gefüllt: iOS hat gerade einen Ort geliefert. Pfeil leer: Das Widget nimmt den letzten bekannten Ort (Ortung gescheitert oder für Widgets nicht erlaubt).
  - Grün „Stand 12:01“: alles nach Plan.
  - Gelb „Stand 12:01“: Eine Quelle fällt aus, die Wetterdaten sind aber noch frisch. Bei meteoblue genügt ein gescheiterter Abruf. Bei DWD und Sunsethue muss zusätzlich der letzte erfolgreiche Abruf mindestens 3 bzw. 12 Stunden zurückliegen, kurze Aussetzer stehen nur unter **Status anzeigen**. Fällt DWD aus, könnte eine neue Warnung fehlen.
  - Rot „Stand gestern 12:02“: Ein Abruf-Zeitfenster wurde verpasst (Daten älter als 16 Stunden).
  - Rot „meteoblue-Key prüfen · Stand …“: meteoblue lehnt den Key ab.
- **Stundenreihe:** JETZT plus die nächsten Stunden mit meteoblue-Icon (Tag/Nacht), Temperatur, gefühlter Temperatur und Regen.
- **Sonnen-Slot:** Sonnenauf- oder -untergang als eigene Spalte in der Zeitleiste. Er zeigt das Wetter-Icon dieser Stunde als Tag-Variante, die Qualität von Sunsethue in % und eine deutsche Bewertung. Ohne Sunsethue berechnet das Widget die Uhrzeit selbst.
- **Tagesreihe:** HEUTE plus 4 Tage mit Icon, Höchstwert in Amber, Tiefstwert in Periwinkle und Regen. So unterscheidet sich der Tiefstwert klar von der gedimmten gefühlten Temperatur in der Stundenreihe. Für heute bis übermorgen gibt es einen Punkt in der Farbe der Sonnenuntergangs-Qualität.
- **Trenner:** feiner Strich zwischen Stunden und Tagen. Bei amtlichen DWD-Unwettern ab Stufe 3 wird er zur farbigen Warnzeile mit Text. Der Text hat Vorrang vor dem Strich. Ist er zu lang für die Zeile, zeigt das Widget die längste Kurzfassung, die passt: erst ohne Stärkewörter und mit den Begleiterscheinungen als Aufzählung („GEWITTER, ORKANBÖEN, STARKREGEN, HAGEL bis morgen 06:00“), dann mit Wochentag statt „morgen“, dann nur das Hauptereignis. Die Warnstufe zeigt weiter die Farbe. Bei Vorab-Warnungen fällt „VORABINFORMATION“ weg.
- **Größen:** Die Icons bekommen den Platz, der nach Text, Strich und Abständen bleibt, höchstens das 1,2-Fache der bisherigen Größe. Ohne Regenzeilen sind das 45/37 pt, mit einer Regenzeile 40/34 pt, wenn beide Reihen eine brauchen 34/29 pt. Die Lücken bleiben klein und gleich, der Strich liegt in der Mitte.
- **Antippen** (beide Größen) prüft im Hintergrund Ort und Datenstand: Ortswechsel über 5 km oder meteoblue-Daten älter als 3 Stunden werden neu geholt (im Rahmen des Budgets), DWD-Warnungen immer; danach zeichnet sich das Widget neu.

## Das kleine Widget

Zwei Layouts mit denselben Daten, Farben und Icons wie das mittlere Widget. Standard ist die Kurve.

- **3 + 3:** oben jetzt, +2 h und +4 h, unten HEUTE und die nächsten zwei Tage. Fällt ein Sonnenauf- oder -untergang vor die +4-h-Stunde, ersetzt er die +2-h-Spalte. Der Strich hat oben und unten 7 pt Abstand; die Icons bekommen den übrigen Platz, höchstens 36/32 pt.
- **Kurve:** Temperatur der nächsten 12 Stunden als weiche Kurve mit Fläche. Kurve und Regenband nutzen jede Stunde, die Uhrzeit steht an jeder zweiten. Jeder Wert steht einmal pro Änderung in der Mitte seiner Strecke: Bei drei Stunden mit 8° steht eine 8 über der mittleren. Ändert sich die Temperatur stündlich, bleiben die Werte mit genug Abstand stehen, zuerst jetzt sowie Höchst- und Tiefstwert. Das Regenband ist immer sichtbar, die Balkenhöhe folgt der Regenmenge. Unten die drei Tage. Die Kurve schießt zwischen zwei Werten nie über sie hinaus.
- **Warnungen:** ultrakurz, nur Hauptereignis und grob wann: „GLATTEIS ab morgen“, „ORKANBÖEN bis 18:00“, „STARKREGEN ab Fr“.
- **Header:** Ort und Farbpunkt wie im mittleren Widget, als Datenstand nur die Uhrzeit („12:01“, „gestern 17:02“) bzw. „Key prüfen“.
- **Welches Layout:** Ohne Einstellung zeigen kleine Widgets die Kurve. Im Script unter **Kleines Widget: Layout** lässt sich der Standard für alle kleinen Widgets ändern. Ein einzelnes Widget kann ihn im Parameter-Feld überschreiben: `kurve` oder `raster`; leer heißt Standard. So passen auch beide nebeneinander.
- Alle Widgets teilen einen Abruf: Das zuerst laufende holt die Daten, die anderen lesen den Speicher.

## Wie es aktuell bleibt

- **meteoblue:** um 06, 12 und 17 Uhr (beim ersten Widget-Durchlauf danach) und bei Ortswechsel über 5 km. Höchstens 98 Abrufe in 30 Tagen, das sind hochgerechnet 9,5 Mio. der 10 Mio. Credits pro Jahr. Ein Abruf kostet laut Header `MB-Credits-Accounted` 8.000 Credits. „Jetzt aktualisieren“ in der App darf über das Budget (höchstens 6 Abrufe pro Tag), zählt aber mit. Der lange Zeitraum verteilt solche Handabrufe über den Monat, statt das Widget anzuhalten.
- **Dazwischen:** Das Widget berechnet zu jeder vollen Stunde aus den gespeicherten Stundenwerten neu, „JETZT“ stimmt also immer.
- **Sunsethue:** nach jedem seiner 6-Stunden-Updates.
- **Ortsname:** von iOS, nur ohne Namen oder nach einem Ortswechsel über 1 km. Apple begrenzt diese Abfragen, nach einem Fehler wartet das Widget 30 Minuten und zeigt so lange den alten Namen.
- **DWD-Warnungen:** alle 30 Minuten. Außerhalb Deutschlands gibt es keine DWD-Warnungen, das Widget zeigt dort einfach keine.
- **Nach Fehlern:** Bei Netz- oder Serverproblemen versucht es meteoblue nach 20 Minuten erneut. Lehnt meteoblue den Key oder die Anfrage ab oder ist die Antwort unbrauchbar, erst im nächsten Zeitfenster. Unbrauchbare Antworten zählen ins Budget, weil meteoblue sie abrechnet. So bleibt das Jahreskontingent auch dann sicher, wenn meteoblue etwas ändert.

## Langzeitbetrieb

- **meteoblue-Key:** Der kostenlose Zugang gilt ein Jahr ab Aktivierung, mit 10 Mio. Credits. Danach lehnt meteoblue den Key ab. Das Widget zeigt dann „meteoblue-Key prüfen“ in Rot im Header und die letzten Daten weiter, bis sie nach 7 Tagen auslaufen. Abhilfe: auf [my.meteoblue.com](https://my.meteoblue.com) den Zugang verlängern oder Credits kaufen, den Key im Script unter **API-Keys einrichten** eintragen. Direkt danach bietet das Script an, zu aktualisieren.
- **Sunsethue:** kostenlos 1.000 Credits pro Tag, das Widget braucht etwa 150.
- **DWD über Bright Sky:** kostenlos, ohne Key.
- **Wenn etwas nicht stimmt:** **Status anzeigen** im Script nennt pro Quelle den letzten Abruf und den letzten Fehler, das Budget der letzten 30 Tage nach Anlass (z. B. „27 von 98 (21 geplant, 6 von Hand)“), bei erschöpftem Budget ab wann wieder abgerufen wird, und den letzten Widget-Durchlauf.
- **Budget zurücksetzen:** Menüpunkt **meteoblue-Budget zurücksetzen**, etwa nach vielen Handabrufen beim Entwickeln. Das Widget vergisst dann die gezählten Abrufe. Das Budget schützt das Jahreskontingent: Wer oft zurücksetzt, braucht früher einen neuen Key.

## Einrichtung auf dem iPhone

1. **Scripting** aus dem App Store installieren, die kostenlose Version reicht.
2. In Scripting ein Script `Wetter` anlegen und in seinen Einstellungen als Remote-Quelle eintragen:
   `https://github.com/DyyP/Wetter-Widget/tree/widget/Wetter`
   Automatische Updates einschalten.
3. Script `Wetter` starten:
   - **API-Keys einrichten:** meteoblue- und Sunsethue-Key. Sie liegen nur im Schlüsselbund dieses iPhones.
   - **Jetzt aktualisieren:** holt einmal alle Daten, merkt sich den Standort und rendert die 93 meteoblue-Icons als scharfe Bilder. Nach einem Update mit neuen Icons einmal wiederholen. Danach arbeitet das Widget selbstständig.
4. **Widget hinzufügen:** Home-Bildschirm lange drücken → `+` → Scripting → mittleres oder kleines Widget → *Widget bearbeiten* → Script `Wetter`. „Remote Updates“ aus, „When Interacting“ auf „Nichts tun“ (dann aktualisiert Antippen das Widget). Parameter beim mittleren Widget leer lassen; beim kleinen leer (Standard aus der App), `kurve` oder `raster`.
5. **Standort für Widgets erlauben:** iOS-Einstellungen → Datenschutz & Sicherheit → Ortungsdienste → Scripting → *Beim Verwenden der App oder Widgets*.

**Status anzeigen** im Script zeigt Keys, letzte Abrufe mit Fehlern, Budget mit Anlässen und das Ergebnis des letzten Widget-Durchlaufs. **Widget-Vorschau** zeigt das mittlere Widget und beide kleinen Layouts mit den echten Daten.

## Entwicklung

```bash
npm ci
npm run check
```

`npm run check` führt Typprüfung (TypeScript 7) und Tests (Vitest) aus, CI macht dasselbe bei jedem Push.

```text
Wetter/                 Das Scripting-Script (Remote-Quelle der App)
  script.json           Name, Version, Symbol
  index.tsx             App-Einstieg: Menü
  widget.tsx            Widget-Einstieg: auffrischen, Modell bauen, zeichnen
  app_intents.tsx       Antippen des Widgets: im Hintergrund prüfen und aktualisieren
  core/                 Reine Logik ohne Scripting-APIs, vollständig getestet
    meteoblue.ts        API-URL, Antwortprüfung, Credits
    sunsethue.ts        Sonnen-Qualität und Bewertung
    dwd.ts              DWD-Warnungen über Bright Sky, Kurzfassungen der Warntexte
    sun.ts              Sonnenzeiten offline
    planner.ts          Wann wird was abgerufen
    model.ts            Was das Widget zeigt: gemeinsamer Teil und Ausschnitt je Layout
    layout.ts           Welches Layout: Widget-Größe, Parameter, App-Einstellung
    picto.ts            Namen der meteoblue-Icons
    svg.ts              Löst <use>-Verweise der Icons für den Scripting-Renderer auf
    format.ts, geo.ts   Formatierung, Koordinaten, Kalendertage, Ortsname
  data/refresh.ts       Abrufablauf für Widget und App
  platform/             Dünne Hüllen um Scripting-APIs: Speicher, Einstellungen, Netz, Ortung und Ortsname, Schlüsselbund, Icons
  app/                  Menü, Keys, Aktualisieren, Status
  ui/                   theme.ts (Design-Tokens, Raster aus Breite und Höhe), parts.tsx (gemeinsame Bausteine),
                        MediumWidget, SmallGridWidget, SmallCurveWidget, WidgetView (wählt die Ansicht),
                        curve.ts (Kurvengeometrie), textWidth.ts (Textbreite schätzen)
test/                   Vitest-Tests für core/
types/scripting.d.ts    Typen der genutzten Scripting-APIs
```

### Regeln

- **Keine Keys im Repo.** Das Repo ist öffentlich, Keys liegen nur im iOS-Schlüsselbund.
- **Keine meteoblue-Icons im Repo.** Sie gehören meteoblue und werden auf dem iPhone geladen und gespeichert.
- **Kein Standort im Repo.** Testdaten nutzen öffentliche Orte (Berlin).
- **`core/` bleibt rein:** keine Scripting-APIs, damit alles in Node testbar ist.
- **Im Widget keine SVGs:** Das Umrechnen sprengt das Speicherlimit des Widgets. SVGs rendert nur die App zu PNGs.
- **SVGs vor dem Rendern auflösen:** Scripting vererbt keine Stile über `<use>`, die meteoblue-Wolken würden schwarz. `core/svg.ts` macht daraus reine Pfade; im Browser pixelgleich mit dem Original (alle 93 Icons geprüft, 12/2026).
- **Typen nur für Genutztes:** `types/scripting.d.ts` enthält nur, was der Code verwendet. Die offiziellen Typen schreibt `npx scripting-cli start` nach `dts/`.

### Branches

- `claude/peaceful-cray-qt71lz`: Arbeits-Branch
- `widget`: freigegebener Stand, von dem sich die App aktualisiert
