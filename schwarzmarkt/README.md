# Schwarzmarkt

Ein Kartenspiel zum Lügen und Handeln für 6 Personen. Die Handys zeigen die Karten, der Laptop ist der gemeinsame Tisch. Nichts zu installieren, Laptop und Handys brauchen Internet.

## Spielen

1. Am Laptop die Startseite öffnen und Schwarzmarkt wählen. Diesen Tab offen und vorne lassen.
2. Alle scannen den QR-Code und geben ihren Namen ein.
3. Am Laptop „Spiel starten“ drücken.

**Handy leer oder gewechselt?** QR-Code oder Code vom Anfang wieder öffnen und denselben Namen eingeben, dann geht es am alten Platz weiter. Der Laptop darf neu geladen werden, das Spiel bleibt erhalten.

## Regeln

- 36 Karten: 8 Gold, 8 Seide, 8 Gewürze, 12 Gerümpel. Alle starten mit 5 Karten, 20 Münzen und einer geheimen Rolle. Schulden sind erlaubt.
- 4 Runden. Wer dran ist, bietet einer Person eine Karte verdeckt an und behauptet, was es ist. Niemand darf zweimal hintereinander an dieselbe Person verkaufen.
- **Kaufen:** Preis bezahlen, die Karte kommt ins Lager.
- **Lüge!:** Die Karte wird gezeigt. Wer falsch liegt, zahlt dem anderen den Preis. Die Karte ist weg.
- 30 Sekunden zum Reden. Danach ertönt am Laptop ein Gong, entschieden wird weiter von Hand.

| Ware | Preis | Wert am Ende |
|---|---|---|
| Gold | 4 | 7 |
| Seide | 3 | 5 |
| Gewürze | 2 | 3 |
| Gerümpel | nicht anbietbar | 0 |

| Rolle | Fähigkeit |
|---|---|
| Zöllner | einmal eine angebotene Karte heimlich ansehen |
| Fälscherin | das erste verkaufte Gerümpel bringt den Preis noch einmal, erst am Ende |
| Diplomat | einmal eine Strafe abwehren |
| Händlerin | +5 mit allen drei Waren im Lager |
| Sammler | +2 je Seide im Lager |
| Bankier | +4 |

Es gewinnt, wer aus Münzen, Lager und Bonus am meisten hat. Bei Gleichstand zählt mehr Gold im Lager, sonst wird der Sieg geteilt.

## Für Entwickler

Schrift: IM Fell English SC (`fonts/`, Lizenz liegt bei).

`game.js` sind die Regeln, `net.js` die Verbindung, `art.js` alle Zeichnungen, `app.js` Handy (`index.html`) und Tisch (`tisch.html`). Vom Segelspiel werden nur `vendor/peerjs.min.js` und `vendor/qrcode.js` mitbenutzt. Tests: `npm test` im Hauptordner. Andere Personenzahl: `tisch.html?spieler=4` (2 bis 7).
