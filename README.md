# Freie Fahrt

Open-World-Fahrsimulation im Browser. Elf Fahrzeuge, zwei Welten, Verkehr, Fußgänger, Tageszeit und Wetter. Läuft auf Smartphone, Tablet und Computer ohne Installation.

- **Falkenstadt:** erfundene deutsche Stadt mit Umland, Autobahn, Bergen, Seen und Rennstrecke (9,2 × 9,2 km)
- **Schwaikheim:** Nachbildung der Gemeinde bei Stuttgart aus amtlichen Geodaten des Landes Baden-Württemberg (4,1 × 4,1 km): 6.782 Gebäude mit echten Dachformen und Höhen, Dachfarben aus dem Luftbild, 1.334 gemessenen Gauben und 1.889 Schornsteinen, Straßen mit Fahrbahn- und Gehwegbreiten aus dem Liegenschaftskataster, Kreisverkehre, B 14 mit Rampen und Brücken, Bahnstrecke mit Tunnel, Bäche, Teiche, Fußwege, Sportplätze, Stromleitungen und 79.197 Bäume mit gemessener Höhe

**Spielen:** https://mussichdasausfuellen.github.io/freie-fahrt/

## Fahrzeuge

| Klasse | Fahrzeug | Leistung | Antrieb |
|---|---|---|---|
| Pkw | Kleinwagen | 95 PS | Front |
| Pkw | Kombi | 190 PS, Diesel | Heck |
| Pkw | Sportcoupé | 510 PS | Heck |
| Pkw | Sportwagen | 560 PS | Allrad |
| Gelände | Geländewagen | 422 PS | Allrad, 3 Sperren, Untersetzung |
| Gelände | Pick-up | 240 PS, Diesel | Allrad, Untersetzung |
| Nutzfahrzeug | Transporter | 150 PS, Diesel | Heck |
| Nutzfahrzeug | Kipper 26 t | 394 PS, Diesel | 6×4 |
| Nutzfahrzeug | Sattelzug 40 t | 449 PS, Diesel | Heck |
| Bus | Gelenkbus 18 m | 360 PS, Diesel | Heck |
| Bus | Reisebus 13 m | 476 PS, Diesel | Heck |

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

Die Motorklänge sind berechnet, nicht aufgenommen. [engine-sim](https://github.com/ange-yaghi/engine-sim) rechnet für jeden Motor (Dreizylinder, Reihensechszylinder, V8, V10 sowie Vier- und Sechszylinder-Diesel) die Druck- und Strömungsverläufe bei 8 bis 10 Drehzahlen unter Volllast und im Schub. Daraus entstehen Klangschleifen mit Auspuff, Ansaugung, Verbrennungsschlag und Mechanik. Im Spiel laufen sie phasengleich zum Kurbelwinkel und werden nach Drehzahl und Last überblendet.

Das Reifengeräusch kommt aus einer Rechnung der Haft-Gleit-Schwingung vieler Profilblöcke. Drei Schleifen (Radieren, Quietschen, Blockieren) werden nach Schräglauf, Schlupf, Radlast und Tempo gemischt. Auf nasser Straße wird es deutlich leiser, auf Schnee und losem Boden quietscht nichts.

## Aufbau

Keine Installation, kein Build. Die 3D-Bibliothek [Three.js](https://threejs.org) (MIT-Lizenz) kommt von jsDelivr und bleibt danach im Gerät gespeichert.

| Datei | Inhalt |
|---|---|
| `js/vehicles.js` | Fahrzeugdaten und Untergründe |
| `js/physics.js` | Fahrphysik |
| `js/world.js` | Höhen, Straßennetz, Grundstücke (Falkenstadt) |
| `js/schwaikheim.js`, `js/ortshaus.js`, `js/ortbau.js` | Welt aus Geodaten, Häuser aus dem 3D-Gebäudemodell, Bäche, Sportplätze, Tunnel, Leitungen |
| `js/chunks.js`, `js/buildings.js` | Aufbau der Kartenstücke und Häuser |
| `js/pflanzen.js` | Bäume, Fernbilder, Gras |
| `js/leben.js` | Fußgänger, S-Bahn |
| `js/textures.js`, `js/material.js`, `js/bild.js` | Oberflächen, Shader, Spiegelungen, Bildnachbearbeitung |
| `js/carmesh.js`, `js/karosserie.js`, `js/flotte.js` | Fahrzeugmodelle, Innenraum, Räder, Verformung |
| `js/traffic.js` | Verkehr, Ampeln, Regelprüfung |
| `js/sky.js`, `js/fx.js` | Himmel, Wetter, Partikel |
| `js/audio.js`, `js/engine-worklet.js` | Klang |
| `js/input.js`, `js/hud.js`, `js/main.js`, `js/daten.js` | Steuerung, Anzeigen, Ablauf, Laden |
| `data/schwaikheim`, `data/foto`, `data/ton` | Geodaten, Texturen, Klänge |

In Schwaikheim lädt das Spiel ab der Grafikstufe „Mittel“ das amtliche Luftbild mit 20 cm Auflösung rund um das Fahrzeug nach (`js/luftbild.js`), und zwar direkt vom Kartendienst des Landes. Es liegt auf dem Boden und auf den Dächern. Abschalten: Menü, „Grafik und Ton“, „Feines Luftbild“. Ohne Netz bleibt das gespeicherte Bild mit 1 m Auflösung.

Welt direkt öffnen: `?welt=schwaikheim` oder `?welt=falkenstadt`

## Quellen und Lizenzen

| Inhalt | Quelle | Lizenz |
|---|---|---|
| Schwaikheim: Geländemodell DGM1, 3D-Gebäude LoD2, Basis-DLM, ALKIS, Oberflächenmodell, Luftbild | LGL-BW (2026), www.lgl-bw.de, bearbeitet | [Datenlizenz Deutschland – Namensnennung – Version 2.0](https://www.govdata.de/dl-de/by-2-0) |
| Texturen für Boden, Putz, Dächer, Rinde | ambientCG, Poly Haven, Nobiax/yughues, bearbeitet | CC0 |
| Laub von Buche, Eiche, Ulme | LordSamueliSolo / LadyLionStudios, Sketchfab ([Buche](https://sketchfab.com/3d-models/beech-trees-free-low-poly-f59546058ee44e73920e79fa78614f21), [Eiche](https://sketchfab.com/3d-models/oak-trees-free-low-poly-7a689370f9ec46cea2cbc94641c225e6), [Ulme](https://sketchfab.com/3d-models/elm-trees-free-low-poly-352c29c013434d6585e74332699310e2)), bearbeitet | CC BY 4.0 |
| Motorsimulation und Auspuff-Impulsantworten | engine-sim, Ange Yaghi | MIT |
| Aufprallgeräusche | Halleck, freesound.org (121621, 121622, 121655, 121664, 121665, 121668, 121669, 121685), Schnitt CryHam, bearbeitet | CC BY 4.0 |
| Regen | jimsim (238155), lebaston100 (243628), freesound.org, bearbeitet | CC BY 4.0 |
