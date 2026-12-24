# Sonnenbucht – Schwimmen: Merge-Notiz

Basis: Kopie von /workspace/sonnenbucht-gh-pages/ (Stand 24.12.2026, inkl. Touch-Steuerung und Links/Rechts-Fix).

## Geänderte/neue Dateien
- assets/swim.js (NEU, ca. 570 Zeilen): gesamte Schwimm-Logik. Hängt sich an die Spielinstanz
  window.__SB_GAME und umschließt diese Instanz-Methoden: moveCircle, driveFoot, syncActors,
  fireControl, interact, exitCar, relocateCar, nearestCar, refreshHud, updateCamera, die.
  Effekte (Ringe/Gischt) und CSS (Touch-Knopf „Schießen“ im Wasser ausgegraut) erzeugt das Modul selbst.
  Die Szene wird über den three.js-Hook __THREE_DEVTOOLS__ abgegriffen (wird nur um observe ergänzt,
  ein vorhandener Handler wie beim Grafik-Upgrade bleibt erhalten).
- assets/game.js: genau EINE Änderung in expose():
  `window.__SUN=e}` -> `window.__SUN=e,window.__SB_GAME=this}`
- index.html: eine Zeile ergänzt, nach game.js und vor touch.js:
  `<script defer src="./assets/swim.js"></script>`
- touch.js, style.css, sb-upgrade.js, models: unverändert.

## Zusammenführen mit Grafik-Upgrade und Schwabing-Orten
- game.js: Die Ein-Token-Änderung in expose() ist unabhängig von Render-/Weltänderungen; bei Konflikt
  einfach `,window.__SB_GAME=this` hinter `window.__SUN=e` übernehmen.
- index.html: swim.js nach game.js einbinden (Reihenfolge zu anderen Zusatzskripten egal, das Modul wartet auf __SB_GAME).
- Land/Wasser wird zur Laufzeit aus world.city.zones gelesen, neue Zonen (z. B. Schwabing-Orte) werden
  automatisch berücksichtigt. Nur die Strand-Zone (id "beach") hat eine flache Wat-Zone.
- Falls das Grafik-Upgrade die Wasserhöhe (aktuell y=0.02) oder die Standhöhe dt (0.27) ändert,
  Konstanten WATER_Y / LAND_Y am Anfang von swim.js anpassen.
