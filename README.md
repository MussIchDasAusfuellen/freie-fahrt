# Freie Fahrt

Open-World-Fahrsimulation im Browser. Fünf Fahrzeuge, zwei Welten, Verkehr, Fußgänger, Tageszeit und Wetter. Läuft auf Smartphone, Tablet und Computer ohne Installation.

- **Falkenstadt:** erfundene deutsche Stadt mit Umland, Autobahn, Bergen, Seen und Rennstrecke (9,2 × 9,2 km)
- **Schwaikheim:** Nachbildung der Gemeinde bei Stuttgart aus amtlichen Geodaten (4,1 × 4,1 km) mit Straßennetz, 5.171 Gebäuden, B 14, Bahnstrecke, Baumbestand, Luftbild und Geländehöhen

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

Die Daten stammen aus veröffentlichten Angaben zu Fahrzeugen der jeweiligen Klasse. Trägheitsmomente, Feder- und Dämpferraten, Reifenbeiwerte und einzelne Übersetzungen sind geschätzt oder so berechnet, dass die Fahrleistungen passen. Die Karosserien sind eigene, klassentypische Entwürfe ohne Marken und keine Nachbildung bestimmter Modelle.

## Klang

Die Motorklänge sind berechnet, nicht aufgenommen. [engine-sim](https://github.com/ange-yaghi/engine-sim) rechnet für jeden Motor (Dreizylinder, V10, V8, zwei Sechszylinder-Diesel) die Druck- und Strömungsverläufe bei 8 bis 10 Drehzahlen unter Volllast und im Schub. Daraus entstehen Klangschleifen mit Auspuff, Ansaugung, Verbrennungsschlag und Mechanik. Im Spiel laufen sie phasengleich zum Kurbelwinkel und werden nach Drehzahl und Last überblendet.

## Aufbau

Keine Installation, kein Build. Die 3D-Bibliothek [Three.js](https://threejs.org) (MIT-Lizenz) kommt von jsDelivr und bleibt danach im Gerät gespeichert.

| Datei | Inhalt |
|---|---|
| `js/vehicles.js` | Fahrzeugdaten und Untergründe |
| `js/physics.js` | Fahrphysik |
| `js/world.js` | Höhen, Straßennetz, Grundstücke (Falkenstadt) |
| `js/schwaikheim.js`, `js/ortshaus.js` | Welt aus Geodaten, Häuser nach Grundriss |
| `js/chunks.js`, `js/buildings.js` | Aufbau der Kartenstücke und Häuser |
| `js/pflanzen.js` | Bäume, Fernbilder, Gras |
| `js/leben.js` | Fußgänger, S-Bahn |
| `js/textures.js`, `js/material.js`, `js/bild.js` | Oberflächen, Shader, Spiegelungen, Bildnachbearbeitung |
| `js/carmesh.js`, `js/karosserie.js` | Fahrzeugmodelle, Innenraum, Räder, Verformung |
| `js/traffic.js` | Verkehr, Ampeln, Regelprüfung |
| `js/sky.js`, `js/fx.js` | Himmel, Wetter, Partikel |
| `js/audio.js`, `js/engine-worklet.js` | Klang |
| `js/input.js`, `js/hud.js`, `js/main.js`, `js/daten.js` | Steuerung, Anzeigen, Ablauf, Laden |
| `data/schwaikheim`, `data/foto`, `data/ton` | Geodaten, Texturen, Klänge |

Welt direkt öffnen: `?welt=schwaikheim` oder `?welt=falkenstadt`

## Quellen und Lizenzen

| Inhalt | Quelle | Lizenz |
|---|---|---|
| Schwaikheim: Luftbild, Straßen, Gebäude, Nutzung | LGL-BW (2026), www.lgl-bw.de, bearbeitet | [Datenlizenz Deutschland – Namensnennung – Version 2.0](https://www.govdata.de/dl-de/by-2-0) |
| Geländehöhen Schwaikheim | Terrain Tiles (Mapzen/AWS; EU-DEM, SRTM), bearbeitet | siehe [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |
| Texturen für Boden, Putz, Dächer, Rinde | ambientCG, Poly Haven, Nobiax/yughues, bearbeitet | CC0 |
| Laub von Buche, Eiche, Ulme | LordSamueliSolo / LadyLionStudios, Sketchfab ([Buche](https://sketchfab.com/3d-models/beech-trees-free-low-poly-f59546058ee44e73920e79fa78614f21), [Eiche](https://sketchfab.com/3d-models/oak-trees-free-low-poly-7a689370f9ec46cea2cbc94641c225e6), [Ulme](https://sketchfab.com/3d-models/elm-trees-free-low-poly-352c29c013434d6585e74332699310e2)), bearbeitet | CC BY 4.0 |
| Motorsimulation und Auspuff-Impulsantworten | engine-sim, Ange Yaghi | MIT |
| Aufprallgeräusche | Halleck, freesound.org (121621, 121622, 121655, 121664, 121665, 121668, 121669, 121685), Schnitt CryHam, bearbeitet | CC BY 4.0 |
| Regen | jimsim (238155), lebaston100 (243628), freesound.org, bearbeitet | CC BY 4.0 |
