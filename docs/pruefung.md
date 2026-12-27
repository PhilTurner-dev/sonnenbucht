# Prüfung vor der Veröffentlichung

Jeder Pull Request wird automatisch geprüft. Erst wenn alles grün ist, kommt er auf `main` und damit online.

| Prüfung | Befehl | Findet |
| --- | --- | --- |
| Persönliche Daten | `node werkzeuge/pruefe-daten.js origin/main` | E-Mail-Adressen, Benutzerordner und private Links in Dateien und neuen Commits. Namen erkennt sie nicht |
| Kennungen | `node werkzeuge/versionen.js --pruefe` | Geänderte Dateien ohne neue Kennung in `index.html` |
| Spiel | `node werkzeuge/pruefe-spiel.js` | Fehler beim Start in Gut, Böse und Leben, verlorene Spielstände, zu viele Zeichenaufrufe, Zugriffe nach außen, eine Messung, die zu viel sendet, automatische Abrufe als Spieler zählt oder sich nicht ausschalten lässt |

Die Prüfung läuft ohne Grafikkarte. Wie flüssig das Spiel auf einem echten iPhone ist, zeigt sie nicht.

## Wenn du etwas änderst

1. Nach jeder Änderung an `assets/` einmal `node werkzeuge/versionen.js` ausführen. Das Skript trägt die neuen Kennungen in `index.html` ein.
2. Gibt es bei `index.html` einen Konflikt, die Zeilen beider Seiten behalten und das Skript noch einmal ausführen.
3. Speichert ein neuer Teil etwas im Leben-Modus, ein Beispiel dafür in `werkzeuge/spielstand-leben.json` ergänzen. Vorhandene Beispiele nicht ändern, denn sie stehen für die Spielstände, die es schon gibt.
4. Die Grenze für Zeichenaufrufe steht oben in `werkzeuge/pruefe-spiel.js`. Zuerst sparen, erst danach anheben.
