# A300F

Trainingssimulator für die Frachtabfertigung. Version 6.
Er zeigt den Weg einer Palette vom Aufbau im Lager über das Vorfeld bis auf ihren Platz im Flugzeug.

Nur für Schulung. Er ersetzt keine freigegebenen Ladeverfahren, keine LIR, kein Loadsheet und nicht die IATA DGR. Rot heißt Fehler im Training. Kein Rot heißt nicht freigegeben.

## So startest du ihn

* Fertige Seite. `dist/index.html` im Browser öffnen. Sie braucht Internet für die 3D Bibliothek.
* Neu bauen. `python3 build.py` packt alle Module in die eine Datei.

## Was drin ist

* Vier Flugzeuge. A300 600F, 777F, A320 und A319.
* Drei Filme. Beladen, Entladen und der ganze Weg vom Lager bis ins Flugzeug. Sie laufen vorwärts und rückwärts. An der Zeitleiste kann man ziehen. Ist eine Position gewählt, zeigt der Film vom Lager nur diese eine. Was später durch dieselbe Tür kommt, fehlt dann noch.
* Aufbau im Lager. Lukas bringt Ware mit dem Stapler. Erik und Fatma tragen je zwei oder drei Stücke vom Rollwagen zur ULD. Der Rest kommt im Zeitraffer. Danach ziehen beide das Netz, spannen die Gurte oder schließen die Türen.
* Ankunft und Abflug mit allen Geräten. Mit Vorfeld folgen die Türen der Phase. Bei Ankunft und Abflug sind sie zu, in der Abfertigung offen. Ohne Vorfeld gibt es dafür einen eigenen Schalter.
* Ein Team aus 23 Personen mit Name und Rolle. Die Namen kann man ändern. Der Knopf Zeigen fliegt zur Person und sucht dabei freie Sicht.
* ULD Aufbau mit Packstücken, Kontur, Netz, Gurten und Prüfung.
* Reiter Animation. Er zeigt den Film A300F Beladung und das Modell zum Selberdrücken. Beide sind eigene Seiten auf claude.ai. Lokal geöffnet steht dort nur der Link.
* Vier Stimmungen (Tag, Abend, Nacht, Regen) und zwei Qualitäten (Hoch, Sparsam für das Handy). In Hoch leuchten die Lampen mit Schein, und die Luft flimmert hinter laufenden Triebwerken. Ohne Vorfeld gibt es ein dunkles Studio.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `index.html` | Oberfläche, Ladeplan, Reiter, Filmleiste, gespeicherter Stand |
| `js/data.js` | Alle technischen Werte. Flugzeuge, Türen, Gewichte, ULD Typen, Konturen. Jeder Wert hat Status und Quelle |
| `js/rules.js` | Prüfregeln ohne 3D. Kontur, Überstand, Auflage, Flächenlast, Gewicht, Tür, Position, Schwerpunkt, AWB Prüfziffer |
| `js/kit.js` | Bausteine für die 3D Formen. Kanten, Material mit Schmutz, Räder |
| `js/look.js` | Licht, Himmel, Schatten, Farbton, Stimmungen, Qualität, warme Luft |
| `js/modelle.js` | Lkw, Lieferwagen, Hallen, Büros und Bäume für den Hintergrund |
| `js/site.js` | Vorfeld, Straßen, Wiese und Wald, Halle, Rollenbahn, Lehre, Waage, Verkehr |
| `js/motion.js` | Wege, Züge mit Dollys, weiche Bewegungen |
| `js/labels.js` | Schilder, die sich nicht verdecken |
| `js/people.js` | Figuren mit Gelenken und Haltungen |
| `js/hand.js` | Tragen von Hand. Greifen, gehen, absetzen und hineinschieben, für Erik, Fatma, Nina und Ali |
| `js/cargo3d.js` | Beladene Paletten, Container, Netze, lose Fracht |
| `js/gse3d.js` | Schlepper, Dollys, Lader, Förderband, Stapler, Treppe, Tankwagen |
| `js/plane3d.js` | Flugzeuge in vier Ansichten. Röntgen, Lack, Schnitt, aus |
| `js/regie.js` | Drehbuch. Aus der Zeit folgt, wo jedes Teil steht |
| `js/welt.js` | Setzt alles zusammen, Kamera, Auswahl, Filme |
| `js/builder.js` | ULD Aufbau mit eigener 3D Ansicht |
| `werkzeug/modelle.py` | Macht aus den Katalog Modellen die Datei `js/modelle.js` |
| `sketchup_vorschau.png` | Bild vom SketchUp Modell der ersten vier ULDs |

## Status der Daten

* **geprüft** Hersteller oder mehrere Quellen stimmen überein
* **aus deinem Dokument** aus den Bildern des Nutzers
* **Quellen widersprechen sich** im Training gilt der vorsichtigere Wert
* **Trainingsannahme** frei gewählt, nicht im Betrieb verwenden
* **nicht verifiziert** aus Geometrie abgeleitet

Maße, die nur für das Bild gebraucht werden, sind geschätzt. Das gilt für Figuren, Geräte, Gebäude, Triebwerke und Fahrwerke. Auch die Lage der Türen am Rumpf, der Einstieg der Crew und die Hebelarme der Schwerpunkt Übung sind aus der Geometrie abgeleitet und nicht verifiziert.

## ULD Typen

PMC, PAG, PAJ, AKE, AKH, RKN, RAP, RLP. Andere Typen werden bewusst nicht angeboten.

Konturen Q6 und Q7 für das Hauptdeck der 777F. QM liegt in der Kontur, QL ragt bewusst etwas darüber. Q4 und Q5 fehlen noch, weil es dafür keine sicheren Höhen gibt.

## Quellen für Modelle

Lkw, Lieferwagen, Lagerhalle, Bürohaus und Baum stammen aus dem freien Katalog von Higgsfield 3D Jutsu. Sie sind verkleinert und umgefärbt. Alles andere ist im Code gebaut. Es gibt keine Firmenlogos.

## Offene Punkte

* Airbus Dokument "Airplane Characteristics A300F4-600" direkt prüfen. Aus der Arbeitsumgebung war es nicht abrufbar.
* Echte Konturkoordinaten, Positionslimits, Stationsarme und Schwerpunktgrenzen aus dem Weight and Balance Handbuch des Betreibers.
* Höhen für Q4 und Q5 aus den Unterlagen des Betreibers.
* Bildrate auf einem echten iPhone messen.
* Container haben im Simulator eine Tür statt eines Netzes. Lose Fracht wird nur gewogen und fährt nicht durch die Lehre. Das ist eine Annahme und soll noch bestätigt werden.
