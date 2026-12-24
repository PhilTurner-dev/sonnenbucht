# Sonnenbucht – Schwabing-Orte rund um den Bonner Platz

Arbeitskopie: /workspace/sonnenbucht-schwabing-v1/ (nicht gepusht).

## Dateien
- NEU assets/schwabing.js: alle Orte, 3D-Bauten, Schilder, Kollision, Minimap-Symbole, HUD „Ort in der Nähe“, Liefermissionen.
- index.html: eine zusätzliche Zeile `<script defer src="./assets/schwabing.js"></script>` nach touch.js.
- assets/game.js: ein Hook `,window.__SB_GAME=this` direkt nach `window.__SUN=e`.
- Sonst unverändert (touch.js, style.css, sb-upgrade.js, robots.txt, .nojekyll, noindex).

## Merge mit dem GTA-6-Upgrade
Konflikte nur möglich, wenn das Upgrade dieselben zwei Stellen ändert (index.html-Skriptliste, Zeile mit window.__SUN=e).
Beide Änderungen sind additiv; schwabing.js klont Geometrien/Materialien aus der Szene und hängt eine eigene Gruppe `sb-schwabing` ein.

## Orte
Echte Namen (öffentlich):
- U-Bahn: U Bonner Platz (U3), U Scheidplatz (U2·U3), U Münchner Freiheit (U3·U6), U Hohenzollernplatz (U2), U Giselastraße (U3·U6), U Petuelring (U3)
- Gymnasien: Maximiliansgymnasium, Oskar-von-Miller-Gymnasium, Gisela-Gymnasium, Sophie-Scholl-Gymnasium, Willi-Graf-Gymnasium
- Plätze/Parks: Bonner Platz, Münchner Freiheit, Kurfürstenplatz, Hohenzollernstraße, Luitpoldpark (Luitpoldhügel)
- Gastronomie (nur Textschild ohne offizielles Logo): Türkitch an der Münchner Freiheit

GTA-Stil-Anspielungen (erfunden, keine echten Marken/Logos):
- Eisdiele Isar-Eis, Pizzeria Bella Schwabing, Kiosk Bonner Eck, Skateshop Halfpipe, Comicladen Panel & Heft

Keine Personennamen, keine Adressen, kein Hinweis auf eine bestimmte Schule.
