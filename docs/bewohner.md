# Bewohner schreiben

Jeder Bewohner ist eine Datei in `assets/bewohner/` mit reinen Daten, ohne Funktionen. Am schnellsten geht es, wenn du `zimt.js` kopierst und anpasst.

1. Datei `assets/bewohner/<id>.js` anlegen (id: Kleinbuchstaben, Ziffern, Bindestrich).
2. In `index.html` eine Zeile vor `bewohner.js` ergänzen.
3. `node werkzeuge/versionen.js` ausführen, auch nach jeder späteren Änderung. Das Skript trägt die Kennung der Datei in `index.html` ein.
4. `node werkzeuge/pruefe-bewohner.js` ausführen. Erst wenn alles in Ordnung ist, ist der Bewohner fertig.

## Felder

| Feld | Inhalt |
| --- | --- |
| `id`, `name`, `rolle`, `icon` | Name höchstens 24 Zeichen, `icon` ist ein Emoji |
| `aussehen` | Werte wie in `BEREICHE` in `assets/figur.js`. Ohne `stil` sieht der Bewohner so aus wie die Spielfigur (normal, Klötzchen, Anime) |
| `plaetze` | Tagesablauf: `ab` (Uhrzeit), `x`, `z`, `text` („vor dem Supermarkt“). Der Gehweg im Viertel liegt bei `z` 217.4, `x` von -210 bis 30. Vor Türen Platz lassen, `x` -186 bis -180 bleibt frei (Weg) |
| `gruss` | genau 4 Begrüßungen, je Freundschaftsstufe eine |
| `gespraeche` | mindestens 2, je mit `ab`, `sagt` und 2 bis 3 `antworten` (`text`, `sagt`) |
| `tipps` | mindestens 1, mit `ab` und `text`. Tipps müssen im Spiel stimmen |
| `mag` | Lieblingsgeschenke, ids aus `ESSEN` in `assets/life-mode.js` |
| `aufgaben` | Aufgaben der Reihe nach, auch leer möglich |

`ab` bei Gesprächen, Tipps und Aufgaben ist die Freundschaftsstufe: 0 neu kennengelernt, 1 bekannt, 2 befreundet, 3 beste Freunde.

## Aufgaben

`id`, `titel`, `ab`, `sagt` (die Bitte), `schritte`, `fertig` (der Dank) und `lohn` mit `geld` (0 bis 20) und `freundschaft` (1 bis 5).

| Schritt | Felder | Erledigt, wenn |
| --- | --- | --- |
| `gehe` | `ort` (id aus `ORTE`) oder `x`, `z` und `ziel` (Name) | man dort ankommt |
| `bringe` | `was` (id aus `ESSEN`), `anzahl` | man es im Gespräch übergibt |
| `rede` | `mit` (id eines Bewohners), `sagt` | man die Person anspricht |
| `ereignis` | `was`, `anzahl` | das Ereignis so oft passiert ist |

Jeder Schritt hat dazu `text`: was zu tun ist, höchstens 60 Zeichen. Ereignisse: `schicht` (Arbeit beendet), `gekocht`, `moebel` (Möbel gekauft). Andere Teile des Spiels melden eigene mit `__SB_BEWOHNER.melde("name")`; der Name kommt dann in `EREIGNISSE` in `assets/bewohner.js`.

## Regeln

- Freundlich, lustig und für Kinder verständlich: kurze Sätze, du-Form, keine Gewalt, keine Angst, kein Kaufdruck.
- Nur erfundene, sprechende Namen wie „Bäckerin Zimt“. Keine üblichen Vornamen, keine echten Personen, Orte, Marken oder Adressen.
- Alles Essen im Spiel ist pflanzlich. Das wird nicht erklärt.
- Keine Fragen nach Name, Alter, Schule oder Wohnort der Spielenden.
