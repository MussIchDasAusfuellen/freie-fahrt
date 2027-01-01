# Freie Fahrt

Open-World-Fahrsimulation im Browser. 27 Fahrzeuge vom Tourenwagen von 1908 bis zum Hubschrauber, drei steuerbare Zugarten, 44 Aufträge, Rennen auf der Straße, auf dem Meer und im Schnee, Navigation, zwei Welten, Verkehr, Fußgänger, Tageszeit und Wetter. Läuft auf Smartphone, Tablet und Computer ohne Installation.

- **Falkenstadt:** erfundene deutsche Großstadt (Stadtkern 2,8 km Durchmesser, rund 1.000 Kreuzungen und 7.800 Gebäude) mit Altstadt, Bankenviertel, Gründerzeitvierteln, Siedlungen und Gewerbe, durchzogen von einem S-förmigen Fluss mit elf Brücken; dazu acht gewachsene Dörfer, Autobahn, Berge, Seen und eine abgesperrte Rennstrecke (9,2 × 9,2 km). Fernzüge, S-Bahnen und Straßenbahnen verbinden die Orte mit der Hauptstadt
- **Schwaikheim und Winnenden:** Nachbildung aus amtlichen Geodaten des Landes Baden-Württemberg (6,4 × 4,1 km) mit Schwaikheim, der Kernstadt Winnenden samt Schelmenholz und dem dazwischen liegenden Leutenbach, ohne die Winnender Teilorte: 17.774 Gebäude mit echten Dachformen und Höhen, Dachfarben aus dem Luftbild, 2.329 gemessenen Gauben und 3.420 Schornsteinen, Straßen mit Fahrbahn- und Gehwegbreiten aus dem Liegenschaftskataster, Kreisverkehre, B 14 mit Rampen, Talbrücke und dem 1,1 km langen, durchfahrbaren Tunnel Leutenbach, Bahnstrecke mit Tunnel und S-Bahn-Betrieb (S3 Backnang–Stuttgart), Bäche, Teiche, Fußwege, Sportplätze, Weinberge, Stromleitungen und rund 124.000 Bäume und Büsche mit gemessener Höhe

**Spielen:** https://mussichdasausfuellen.github.io/freie-fahrt/

## Fahrzeuge

| Klasse | Fahrzeug | Leistung | Antrieb |
|---|---|---|---|
| Pkw | Kleinwagen | 95 PS | Front |
| Pkw | Limousine | 299 PS, Turbo | Heck |
| Pkw | Roadster mit Stoffverdeck | 184 PS | Heck |
| Pkw | Sportwagen | 525 PS, Sechszylinder-Boxer | Heckmotor, Heckantrieb |
| Gelände | Geländewagen | 422 PS | Allrad, 3 Sperren, Untersetzung |
| Gelände | Strandbuggy | 210 PS, Boxer | Heck, 52 bis 62 cm Federweg |
| Gelände | Pick-up | 475 PS, V8-Diesel | Allrad, 3 Sperren, Untersetzung |
| Pkw | Van | 150 PS, Diesel | Front |
| Nutzfahrzeug | Kipper 26 t | 394 PS, Diesel | 6×4 |
| Nutzfahrzeug | Sattelzug 40 t | 449 PS, Diesel | Heck |
| Bus | Gelenkbus 18 m | 360 PS, Diesel | Heck |
| Bus | Reisebus 13 m | 476 PS, Diesel | Heck |
| Nutzfahrzeug | Laster 12 t | 250 PS, Diesel | Heck |
| Einsatz | Rettungswagen | 190 PS, Diesel | Heck, Blaulicht und Martinshorn |
| Rennen | Go-Kart | 34 PS, Zweitakt | Heck |
| Rennen | Formel 3 | 380 PS, V6 | Heck, Abtrieb |
| Luft | Hubschrauber | 2 Turbinen, 1.200 PS | Rotor |
| Oldtimer | Tourenwagen 1908 | 20 PS, Vierzylinder, 2 Gänge | Heck |
| Oldtimer | Rekordwagen 1909 | 200 PS, 21,5 Liter Vierzylinder | Heck über Ketten |
| Oldtimer | Grand-Prix-Wagen 1937 | 592 PS, Achtzylinder mit Kompressor | Heck |
| Oldtimer | Kleinwagen 50er 1955 | 30 PS, Boxer, luftgekühlt | Heckmotor, Heckantrieb |
| Oldtimer | Kabinenroller 1955 | 13 PS, Einzylinder | Heck |
| Oldtimer | Straßenkreuzer 1959 | 345 PS, V8 | Heck |
| Oldtimer | Roadster 60er 1961 | 230 PS, Reihensechszylinder | Heck |
| Oldtimer | V8-Coupé 1969 | 380 PS, V8 | Heck |
| Oldtimer | Keil-Sportwagen 1974 | 375 PS, V12 | Mittelmotor, Heckantrieb |
| Oldtimer | Rallyewagen 1985 | 306 PS, Fünfzylinder mit Turbolader | Allrad |

Alle Karosserien sind eigene Entwürfe in den Maßen ihrer Klasse, aufgebaut aus Formlinien mit festen Kanten. Die Oldtimer haben eigene Cockpits mit Zeigeruhren, die echte Werte zeigen. ABS und die übrigen Assistenzsysteme lassen sich für ein Fahrgefühl wie damals im selben Menü abschalten.

Auswahl im Menü „Fahrzeug“: oben nach Art sortiert, in der Mitte das Fahrzeug auf der Drehbühne (ziehen dreht es), links die Assistenzsysteme, rechts die technischen Daten.

## Profile und Konto

Auf dem Startbildschirm wählt man ein Profil oder legt ein neues an, danach die Welt. Kontostand, Buchungen, beste Wertungen und Rennzeiten gehören zum Profil. Sie liegen im Browser des Geräts. Im Menü „Konto“ lassen sie sich zusätzlich mit GitHub abgleichen: Sie stehen dann als lesbare Textdatei `profile.json` im Repository `freie-fahrt-spielstaende` und sind auf allen verbundenen Geräten gleich. Gespielt werden kann auch ohne Netz, der Rest wird nachgeholt. Der Zugriffsschlüssel steht nicht im Spiel, sondern wird je Gerät einmal eingetragen, bei weiteren Geräten per QR-Code (`js/abgleich.js`, `js/qr.js`).

## Navigation

Die kleine Karte dreht sich mit dem Fahrzeug, der weiße Pfeil mit „N“ am Rand zeigt nach Norden.

Karte öffnen, Stelle oder Markierung antippen, „Navigation starten“ oder „Hinspringen“ wählen. Links unter der kleinen Karte stehen dann Abbiegepfeil, Entfernung bis dorthin, Gesamtstrecke und ungefähre Fahrzeit. Die Leiste darunter füllt sich, je näher das nächste Ereignis kommt. Zusätzlich liegt der Weg vor Kreuzungen, Kreisverkehren, Aus- und Auffahrten als gelber Abbiegepfeil auf der eigenen Fahrspur, mit Vorankündigung und schwebenden Winkeln hinter der Kreuzung (`js/wegpfeil.js`). Gesucht wird der schnellste Weg über das Straßennetz; wer abbiegt, wo er nicht soll, bekommt einen neuen Weg (`js/navi.js`).

## Aufträge (Falkenstadt)

Start im Menü „Aufträge“ oder an einer Markierung auf der Karte. Jeder Auftrag bringt je nach Wertung Geld aufs Konto, auch jede Zugfahrt.

- **Kipper (7):** Im neuen Steinbruch bei Steinach mit dem Portalbagger beladen (selbst steuern oder „Automatik“) und den Schutt auf die Baustelle einer Gemeinde kippen. Masse und Schwerpunkt ändern sich mit der Ladung
- **Lieferungen (8):** mit Laster oder Sattelzug zwischen sechs Gewerbegebieten. Termin und Zustand der Ware zählen
- **Buslinien (5):** höchstens zehn Haltestellen, Türen öffnen, Fahrgäste aus- und einsteigen lassen, pünktlich weiter
- **Rettungsdienst (6):** mit Blaulicht zum Unfall und den Patienten in die nächste von drei Kliniken. Autos fahren rechts ran und halten an Kreuzungen, Bußgelder entfallen bei Blaulicht
- **Hubschrauber (6):** zehn Landeplätze: Heliport, Hochhausdach, drei Kliniken, Motodrom, Bergstation, Stausee, Seeheim, Fischbach
- **Bahn (12):** siehe „Zug fahren“

## Autorennen (Falkenstadt)

An der Zufahrt zum Fahrerlager öffnet sich die Auswahl, ebenso im Menü „Rennen“: Kartrennen, Formel-3-Rennen, Geländerennen auf der neuen, 2,2 km langen Crossstrecke mit Schanzen, Wellen und Steilkurven sowie freies Fahren auf beiden Strecken. Bis zu sieben Gegner in drei Stärken, Bestenliste je Profil (`js/rennen.js`).

## Strandbad Seeheim (Falkenstadt, Südküste)

Schnellreise „Strandbad Seeheim“. 1,2 km Sandstrand mit Promenade, Palmen, Sonnenschirmen, Liegen, Badegästen, Schwimmern, Volleyballfeldern und drei Stegen, die sich mit dem Auto befahren lassen.

- **Wasserfahrzeuge:** Jetski, Sportboot und Segelboot. Entweder im Menü „Fahrzeug“ unter „Wasser“ wählen oder mit dem Auto auf dem Steg neben einem liegenden Boot anhalten und „steuern“ antippen
- **Segeln:** Winkel von Großsegel und Vorsegel sowie das Ruder sind einzeln einstellbar. Der Verklicker auf dem Mast und die Windanzeige links zeigen den scheinbaren Wind, der rote Bereich den Winkel, in dem das Boot nicht segeln kann. Die grünen Striche an den Reglern markieren die günstigste Stellung, „Trimm automatik“ übernimmt das Einstellen
- **Rennen:** Jetski-Sprint, Inselrunde, Küstenrennen, Bojenslalom, Regatta Seeheim, Inselregatta

## Skigebiet Falkenhorn (Falkenstadt, Norden)

Schnellreise „Skigebiet Falkenhorn“, an der Talstation „Ski anschnallen“ oder „Snowboard anschnallen“ wählen. Eine Gondelbahn und zwei Sessellifte, auf denen man mitfährt (abkürzbar), blaue, rote und schwarze Abfahrt von 1,5 bis 2,1 km Länge und ein Funpark mit Schanzen.

- **Fahren:** Ohne Eingabe gleitet man, Hocke macht schneller, Bremsen stellt quer. Für einen Sprung „Sprung“ halten und loslassen. In der Luft drehen die Lenkbefehle, Bremsen greift ans Brett. Wer quer landet, stürzt
- **Rennen:** Familienpokal, Falkenhorn-Abfahrt, Riesenslalom, Teufelsrinne und Snowboard-Cross mit Gegnern, dazu zwei Sprungwettbewerbe nach Punkten

## Bergtunnel (Falkenstadt)

Falkenhorntunnel (1.200 m), Steinbocktunnel (450 m), Rabentunnel (230 m), Kreuzbergtunnel (220 m) und Ahorntunnel (120 m) auf den Bergstraßen im Norden.

## Steuerung

| Funktion | Touch | Controller (Xbox-Belegung) | Tastatur |
|---|---|---|---|
| Lenken | Lenkfeld links (oder Tasten, Neigen) | Linker Stick | A / D, ← / → |
| Gas / Bremse | Pedale rechts, Höhe = Pedalweg | RT / LT | W / S, ↑ / ↓ |
| Rückwärts | Bremse im Stand halten | LT halten | S halten |
| Handbremse | Handbremse | A | Leertaste |
| Feststellbremse (alle Straßen- und Geländefahrzeuge, löst sich beim Gasgeben) | Parken | A im Stand 1 s halten | P |
| Schalten von Hand | + / − | RB / LB | E / Q |
| Zurücksetzen, reparieren | Zurück | B | R |
| Fahrzeug / Kamera | oben rechts | Ansicht / Y | V / C |
| Sperren und Untersetzung (Geländewagen, Pick-up) | Sperren | X | X |
| Verdeck öffnen und schließen (Roadster, bis 50 km/h) | Verdeck | X | X |
| Messwerte | Menü | Steuerkreuz ↓ | T |
| Auftrag annehmen | Schaltfläche | X | Enter |
| Blaulicht | Blaulicht | X | X |
| Hubschrauber: Nase und Kurve / steigen, sinken | rundes Feld / Pedale | Linker Stick / RT, LT | W S A D / E, Q |
| Hubschrauber: seitlich fliegen, ohne zu drehen | Pfeile über „Seitwärts“ | LB / RB | Y / X oder , / . |
| Bagger: drehen, Ausleger / heben, senken / greifen | rundes Feld / Pedale / Greifen | Linker Stick / RT, LT / X | A D W S / E, Q / Enter |
| Jetski, Sportboot | wie Auto | RT / LT, linker Stick | W / S, A / D |
| Segelboot: Ruder | Lenkfeld | Linker Stick | A / D |
| Segelboot: Großsegel dichtholen / fieren | Regler | RT / LT | W / S |
| Segelboot: Vorsegel dichtholen / fieren | Regler | RB / LB | ↑ / ↓ |
| Ski, Snowboard: Hocke / Bremsen / Sprung | Schaltflächen | RT / LT / A | W / S / Leertaste |
| Bus: Türen | Türen öffnen, schließen | RB / LB | E / F |

## Fahrphysik

Jeder Fahrzeugteil ist ein starrer Körper mit sechs Freiheitsgraden, gerechnet mit 240 Schritten je Sekunde.

- **Lastwechsel:** Beim Gaswegnehmen bremst der Motor die Antriebsräder, die Last wandert nach vorn, das Heck wird leicht und drängt nach außen. Fahrwerk und Reifen jedes Fahrzeugs sind darauf abgestimmt: deutlich spürbar, mit Gegenlenken fangbar
- **Reifen:** Längs- und Querschlupf kombiniert, Einlauflänge, Radlastabhängigkeit von Haftung und Schräglaufwinkel, Gleitreibung, Aquaplaning, eigene Werte je Untergrund und Wetter
- **Fahrwerk:** jedes Rad als eigene Masse zwischen Reifen- und Aufbaufeder, Dämpfer mit Knick (straff bei langsamer, weich bei schneller Bewegung), Stabilisator, Zusatzfeder und Anschlag, Hinterachse lenkt beim Ein- und Ausfedern leicht mit, Ackermann-Lenkung
- **Antrieb:** Volllastkennlinie, Turboaufbau, Schleppmoment, Reibkupplung oder Drehmomentwandler, echte Gangsprünge, offene, gesperrte und Lamellendifferenziale
- **Regelsysteme:** ABS, ESP (Voll, Sport, Aus), Antriebsschlupfregelung, Gegenlenkhilfe (abschaltbar)
- **Gelenke:** Königszapfen und Drehkranz mit Wank- und Knickkopplung
- **Unfälle:** Impulsrechnung mit Reibung. Die Karosserie hängt an einem Gitter aus Knoten und Stäben mit Knautschzonen und steifer Fahrgastzelle (`js/schaden.js`): Blech faltet sich, Scheiben reißen, Leuchten erlöschen, Stoßfänger und Anbauteile reißen ab. Dazu verbogene Spur, Reifenpanne, Kühler- und Motorschaden

Die Daten stammen aus veröffentlichten Angaben zu Fahrzeugen der jeweiligen Klasse. Trägheitsmomente, Feder- und Dämpferraten, Reifenbeiwerte und einzelne Übersetzungen sind geschätzt oder so berechnet, dass die Fahrleistungen passen. Alle fahrbaren Fahrzeuge sind eigene Entwürfe in der Größe und Technik ihrer Klasse und bilden kein bestimmtes heutiges Serienmodell nach. Die Autos im Verkehr sind freie 3D-Modelle ohne Marken (siehe Quellen).

## Bahn

- **Falkenstadt:** zweigleisige Hauptstrecke von Kartenrand zu Kartenrand über Talheim, Falkenstadt West, Hauptbahnhof, Motodrom und Seedorf, dazu die Ringbahn der S2 über Seeheim, Fischbach und Auwiesen. Darauf fahren Fernzüge, die Linien S1 und S2 und Güterzüge. Zwei Straßenbahnlinien (Waldhausen – Hauptbahnhof, Auenheim – Birkenau) führen durch die Stadt, dort im Straßenraum, außerhalb auf eigenem Rasengleis
- **Schwaikheim und Winnenden:** S3 zwischen Backnang und Stuttgart mit Halt in beiden Bahnhöfen, ein Regionalzug und ein Güterzug auf der amtlichen Trasse
- Kein Zug macht auf der Strecke kehrt: Die S2 fährt als zweigleisiger Ring Hauptbahnhof–Seeheim–Fischbach–Auwiesen (je Gleis eine Richtung), die Straßenbahnen wenden an allen vier Endpunkten in Schleifen, die Hauptstrecke verlässt die Karte durch Tunnel
- Fahrgeräusch mit einer festen Übersetzung: Zahneingriff und Motor steigen vom Anfahren bis zur Höchstgeschwindigkeit stetig mit der Raddrehzahl
- Die Züge halten an den Bahnsteigen, schließen Bahnübergänge und werfen Licht. Straßenbahnen haben an Ampeln Vorrang. Autos und Lkw des Verkehrs halten an Schranken und Haltestellen
- Bahnübergang bei Rotlicht überfahren kostet ein Bußgeld, ein Zusammenstoß mit einem Zug beschädigt das Auto
- Alle Züge sind eigene Entwürfe ohne Marken (`js/gleise.js`, `js/bahnbau.js`, `js/zugmodell.js`, `js/zuege.js`)

## Zug fahren (Falkenstadt)

Im Menü „Aufträge“ den Bereich „Bahn“ öffnen oder im Menü „Fahrzeug“ die Art „Bahn“ wählen. Es gibt zwölf Aufträge für Straßenbahn (Linien 1 und 2), S-Bahn (S1, S2) und Fernzug.

- **Ablauf:** Türen rechts öffnen, Fahrgäste aus- und einsteigen lassen, Türen schließen, auf das Signal warten, abfahren und mit der Zugspitze an der H-Tafel halten. Der Fahrplan wird aus Tempotafeln, Haltezeiten und Ampeln der Strecke berechnet
- **Führerstand:** je Zugart ein eigener Entwurf mit Tacho samt Bremskurve, Fahrplan, Tür- und Fahrgastanzeige, Türkamera (ab „Mittel“), beweglichem Fahrbremshebel, Leuchttastern, Manometern, Wischer und Regentropfen auf der Scheibe. Weitere Blicke: außen, Vorbeifahrt, Türblick
- **Strecke:** Hauptsignale mit Blockabschnitten, Balkensignale der Straßenbahn, Geschwindigkeitstafeln, Schranken. Ein überfahrenes Haltsignal oder deutliche Überschreitung löst eine Zwangsbremsung aus, offene Türen sperren die Fahrt
- **Fahrdynamik:** Anfahrgrenze, Leistungsgrenze, Kraftanstieg, Fahrwiderstand, Neigung und Haftung bei Nässe, Schnee und Eis. Werte sind typisch für die Zugart, nicht die eines bestimmten Fahrzeugs
- **Wertung:** Pünktlichkeit, Haltegenauigkeit, sanftes Bremsen, Türbedienung; Abzüge für Regelverstöße. Bestwerte und Lohn gehören zum Profil

| Zug | Controller | Tastatur |
|---|---|---|
| Hebel Fahren / Bremsen | RT / LT | W / S oder Pfeile |
| Hebel auf 0, Notbremse | X, A | X, Leertaste |
| Türen links / rechts, schließen | LB / RB | Q / E, F |
| Pfeife oder Klingel | linker Stick | H |
| Richtung, Wischer | B, Ansicht | R, V |
| Licht außen / innen | Steuerkreuz ↑ / ↓ | L / B |
| Kamera | Y | C |

Dateien: `js/zugfahrt.js` (Fahrt, Aufträge, Wertung), `js/fuehrerstand.js` und `js/kabbau.js` (Führerstände), `js/fahrgaeste.js`, `js/signale.js`.

## Welt laden

Die Umgebung entsteht in Kartenstücken von 256 m in eigenen Rechenkernen (`js/bauwerk.js`), während du fährst. Jedes fertige Stück erscheint sofort, bis dahin steht dort die Fernansicht.

Auf der B 14 liegen die amtlichen Fahrbahnachsen stellenweise nur 7 m auseinander. Dort rücken beide Fahrbahnen im Spiel bis zu 2,6 m nach außen, damit zwei volle Spuren je Richtung und die Mittelplanke Platz haben.

## Grafik

- **Bäume:** vier Stufen aus derselben Wuchsform (volles Modell bis 46 m, Modell mit Ästen und Zweigen bis 210 m, Bildkreuz dahinter; Werte für „Mittel“), im Bild fließend ineinander überblendet. Zwei Schattenkarten: scharf um das Fahrzeug, grob bis 190 m Entfernung, Laubschatten mit Lichtflecken
- **Fahrzeuge:** Netze mit 18.000 bis 125.000 Dreiecken, Lack mit Klarlack und Spiegelung der Umgebung, Innenraum, verformbar. Verkehr und geparkte Autos aus zehn Modellen mit je rund 7.000 Dreiecken
- **Fassaden:** Fenster mit Laibung, Rahmen, Rollläden, Vorhängen und eingerichteten Räumen, je Bildpunkt aus dem Blickstrahl gerechnet (`js/fassade.js`)
- **Himmel:** Raumwolken in einer 3D-Schicht, laufend neu gerechnet und überblendet (`js/wolken.js`)
- **Bild:** Die Szene wird ab der Stufe „Mittel“ kleiner berechnet und über mehrere Bilder zum scharfen Vollbild zusammengesetzt, dazu Umgebungsverdeckung, Überstrahlung und eine Belichtung, die sich wie das Auge anpasst (`js/bild.js`). Die Berechnungsgröße regelt sich nach der Bildrate

## Klang

Die Motorklänge stammen aus echten Aufnahmen: Sportwagen-V10, V8 auf dem Prüfstand, Reihensechszylinder mit Turbolader, luftgekühlter Boxer, Dreizylinder, Transporter- und Lkw-Diesel, alter Linienbus und weitere. Die Aufnahmen sind auf feste Drehzahlen gerechnet, getrennt nach Volllast und Schub. Im Spiel laufen sie phasengleich zum Kurbelwinkel und werden nach Drehzahl und Last überblendet. Alle Stufen eines Fahrzeugs teilen sich Zündordnungsmuster, Resonanzen, Phasenlage und das Verhältnis von Ton zu Rauschen, damit der Motor über den ganzen Bereich wie derselbe klingt. Hupen, Martinshorn, Anlasser, Fehlzündungen, das Abblasen des Laders und der Hubschrauber sind ebenfalls aufgenommen. Alle Urheber stehen in [data/ton/QUELLEN.md](data/ton/QUELLEN.md).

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
| `js/leben.js` | Fußgänger: Wege, Gespräche, Überqueren, Reaktionen auf den Spieler, Sprechblasen |
| `js/menschen.js` | Menschenmodell mit 15 Knochen, Gesicht, Kleidung; Gang, Gesten, Sitzen, Liegen |
| `js/plaetze.js`, `js/platzbau.js` | Gewerbehöfe, Baustellen, Kliniken, Landeplätze, Steinbruch, Crossstrecke |
| `js/auftrag.js`, `js/bagger.js`, `js/rennen.js` | Aufträge, Portalbagger, Rennen |
| `js/navi.js`, `js/wegpfeil.js`, `js/karte.js`, `js/spieler.js`, `js/abgleich.js`, `js/garage.js` | Navigation, Pfeile auf der Straße, Karte, Profile und ihr Abgleich zwischen Geräten, Fahrzeugmenü |
| `js/flug.js`, `js/heli.js` | Flugphysik, Rotor |
| `js/gleise.js`, `js/bahnbau.js` | Trassen, Bahnhöfe, Bahnübergänge, Straßenbahngleise |
| `js/tunnel.js` | Straßentunnel in beiden Welten |
| `js/gebiete.js`, `js/gebietsbau.js`, `js/gebietsleben.js` | Strand und Skigebiet: Form, Bauten, Badegäste, Liegeplätze, Lifte |
| `js/sport.js`, `js/boot.js`, `js/brett.js`, `js/sportmodelle.js` | Boote, Ski und Snowboard: Rennen und Anzeigen, Fahrphysik, Modelle |
| `js/zugmodell.js`, `js/zuege.js` | Züge und Fahrbetrieb |
| `js/textures.js`, `js/material.js`, `js/bild.js` | Oberflächen, Shader, Spiegelungen, Bildnachbearbeitung |
| `js/auto.js` | Fahrzeugmodelle aus Dateien, Lack, Verformung |
| `js/carmesh.js`, `js/karosserie.js`, `js/flotte.js` | gezeichnete Fahrzeuge (Busse, Lkw), Räder, Ersatz ohne Netz |
| `js/scheinwerfer.js`, `js/leuchten.js` | Zwei Lichtkegel je Fahrzeug, Lage der Leuchten |
| `js/cockpit.js`, `js/cockpitbild.js`, `js/cockpitalt.js` | Cockpits aller Fahrzeuge mit Bildschirmen, Spiegeln, Regen und Wischern |
| `js/dekor.js` | Feinheiten der Karosserien: LED-Leuchten, Lufteinlässe, Griffe, Tankklappe, Rückstrahler |
| `js/radio.js` | Internetradio mit Suche über radio-browser.info |
| `js/traffic.js` | Verkehr, Ampeln, Regelprüfung |
| `js/sky.js`, `js/wolken.js`, `js/fx.js` | Himmel, Wolken, Wetter, Partikel |
| `js/fassade.js` | Fenster und Räume der Häuser |
| `js/audio.js`, `js/engine-worklet.js` | Klang |
| `js/input.js`, `js/hud.js`, `js/main.js`, `js/daten.js` | Steuerung, Anzeigen, Ablauf, Laden |
| `data/autos`, `data/himmel` | Fahrzeugmodelle, Rauschkörper für Wolken |
| `data/schwaikheim`, `data/foto`, `data/ton` | Geodaten, Texturen, Klänge |

In Schwaikheim lädt das Spiel ab der Grafikstufe „Mittel“ das amtliche Luftbild mit 20 cm Auflösung rund um das Fahrzeug nach (`js/luftbild.js`), und zwar direkt vom Kartendienst des Landes. Es liegt auf dem Boden und auf den Dächern. Abschalten: Menü, „Grafik und Ton“, „Feines Luftbild“. Ohne Netz bleibt das gespeicherte Bild mit 1 m Auflösung.

Welt direkt öffnen: `?welt=schwaikheim` oder `?welt=falkenstadt`

## Quellen und Lizenzen

| Inhalt | Quelle | Lizenz |
|---|---|---|
| Schwaikheim und Winnenden: Geländemodell DGM1, 3D-Gebäude LoD2, Basis-DLM, ALKIS, Oberflächenmodell, Luftbild | LGL-BW (2026), www.lgl-bw.de, bearbeitet | [Datenlizenz Deutschland – Namensnennung – Version 2.0](https://www.govdata.de/dl-de/by-2-0) |
| Winnenden und Leutenbach: Achsen von Straßen, Wegen, Bahn und Bächen (basemap.de Web Vektor) | © basemap.de / BKG (2026), Datenquellen: GeoBasis-DE, bearbeitet | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de) |
| Verkehr und frühere Modelle | [Generic Sport Coupé Car](https://sketchfab.com/3d-models/820a13c4831c41959ce75e6c2014e882), Márcio Meireles, bearbeitet | CC BY 4.0 |
| Alle fahrbaren Fahrzeuge, Lkw im Verkehr | eigene Modelle, mit eigenem Werkzeug gerechnet | – |
| Verkehr und frühere Modelle | [Generic Sedan Car](https://sketchfab.com/3d-models/58c33766470d46e7b2aed542650494e5), Márcio Meireles, bearbeitet | CC BY 4.0 |
| Verkehr, geparkte Autos | [Generic passenger car pack](https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5), Comrade1280, bearbeitet | CC BY 4.0 |
| Frühere Modelle | [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), © 2024 Darmstadt Graphics Group GmbH, Eric Chadwick, nach „Free Concept Car 004“ von Unity Fan, bearbeitet, Logos entfernt | CC BY 4.0 |
| Texturen für Boden, Putz, Dächer, Rinde | ambientCG, Poly Haven, Nobiax/yughues, bearbeitet | CC0 |
| Laub von Buche, Eiche, Ulme | LordSamueliSolo / LadyLionStudios, Sketchfab ([Buche](https://sketchfab.com/3d-models/beech-trees-free-low-poly-f59546058ee44e73920e79fa78614f21), [Eiche](https://sketchfab.com/3d-models/oak-trees-free-low-poly-7a689370f9ec46cea2cbc94641c225e6), [Ulme](https://sketchfab.com/3d-models/elm-trees-free-low-poly-352c29c013434d6585e74332699310e2)), bearbeitet | CC BY 4.0 |
| Motoren, Hupen, Anlasser, Fehlzündungen, Hubschrauber | siehe [data/ton/QUELLEN.md](data/ton/QUELLEN.md) | CC0, CC BY 3.0, CC BY 4.0 |
| Aufprallgeräusche | Halleck, freesound.org (121621, 121622, 121655, 121664, 121665, 121668, 121669, 121685), Schnitt CryHam, bearbeitet | CC BY 4.0 |
| Regen | jimsim (238155), lebaston100 (243628), freesound.org, bearbeitet | CC BY 4.0 |
