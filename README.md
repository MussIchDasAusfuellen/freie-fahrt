# Freie Fahrt

Open-World-Fahrsimulation im Browser. Fünf Fahrzeuge, eine deutsche Stadt mit Umland (9,2 × 9,2 km), Verkehr, Ampeln, Tageszeit und Wetter. Läuft auf Smartphone, Tablet und Computer ohne Installation.

**Spielen:** https://mussichdasausfuellen.github.io/freie-fahrt/

## Steuerung

| Funktion | Touch | Controller (Xbox-Belegung) | Tastatur |
|---|---|---|---|
| Lenken | Lenkfeld links (oder Tasten, Neigen) | Linker Stick | A / D, ← / → |
| Gas / Bremse | Pedale rechts, Höhe = Pedalweg | RT / LT | W / S, ↑ / ↓ |
| Rückwärts | Bremse im Stand halten | LT halten | S halten |
| Handbremse | Handbremse | A | Leertaste |
| Schalten von Hand | + / − | RB / LB | E / Q |
| Zurücksetzen, reparieren | Zurück | B | R |
| Fahrzeug / Kamera | oben rechts | Ansicht / Y | V / C |
| Sperren und Untersetzung (Geländewagen) | Sperren | X | X |
| Messwerte | Menü | Steuerkreuz ↓ | T |

## Fahrphysik

Jeder Fahrzeugteil ist ein starrer Körper mit sechs Freiheitsgraden, gerechnet mit 240 Schritten je Sekunde.

- **Reifen:** Längs- und Querschlupf kombiniert, Einlauflänge, Radlastabhängigkeit, Gleitreibung, Aquaplaning, eigene Werte je Untergrund und Wetter
- **Fahrwerk:** Feder, Dämpfer (Druck- und Zugstufe), Stabilisator und Anschlagpuffer je Rad, Ackermann-Lenkung
- **Antrieb:** Volllastkennlinie, Turboaufbau, Schleppmoment, Reibkupplung oder Drehmomentwandler, echte Gangsprünge, offene, gesperrte und Lamellendifferenziale
- **Regelsysteme:** ABS, ESP, Antriebsschlupfregelung (abschaltbar)
- **Gelenke:** Königszapfen und Drehkranz mit Wank- und Knickkopplung
- **Unfälle:** Impulsrechnung mit Reibung, Stauchtiefe nach Geschwindigkeitsänderung, verbogene Spur, Reifenpanne, Kühler- und Motorschaden

Die Daten stammen aus veröffentlichten Angaben zu Fahrzeugen der jeweiligen Klasse. Trägheitsmomente, Feder- und Dämpferraten, Reifenbeiwerte und einzelne Übersetzungen sind geschätzt oder so berechnet, dass die Fahrleistungen passen. Die Karosserien sind eigene Entwürfe ohne Marken.

## Aufbau

Keine Bilddateien, keine Installation, kein Build. Alle Oberflächen, Modelle und Klänge entstehen beim Start im Browser. Die 3D-Bibliothek [Three.js](https://threejs.org) (MIT-Lizenz) kommt von jsDelivr und bleibt danach im Gerät gespeichert.

| Datei | Inhalt |
|---|---|
| `js/vehicles.js` | Fahrzeugdaten und Untergründe |
| `js/physics.js` | Fahrphysik |
| `js/world.js` | Höhen, Straßennetz, Grundstücke |
| `js/chunks.js`, `js/buildings.js` | Aufbau der Kartenstücke und Häuser |
| `js/textures.js`, `js/material.js` | Oberflächen und Shader |
| `js/carmesh.js` | Fahrzeugmodelle und Verformung |
| `js/traffic.js` | Verkehr, Ampeln, Regelprüfung |
| `js/sky.js`, `js/fx.js` | Himmel, Wetter, Partikel |
| `js/audio.js`, `js/engine-worklet.js` | Klang |
| `js/input.js`, `js/hud.js`, `js/main.js` | Steuerung, Anzeigen, Ablauf |
