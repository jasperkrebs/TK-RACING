# Schwarzmarkt

Ein Kartenspiel zum Lügen und Handeln für 6 Personen. Die Handys zeigen die Karten, der Laptop ist Server und gemeinsamer Bildschirm. Läuft im eigenen WLAN, auch ohne Internet.

## Starten (Windows)

1. Einmalig [Node.js](https://nodejs.org/de/download) installieren (LTS-Version).
2. `start.bat` doppelklicken. Der Tisch öffnet sich im Browser. Das schwarze Fenster offen lassen.
3. Fragt die Windows-Firewall, den Zugriff für **private Netzwerke** erlauben.
4. Alle scannen den QR-Code und geben ihren Namen ein. Dann am Laptop „Spiel starten“ drücken.

Mac oder Linux: `npm start` in diesem Ordner.

**Handys erreichen die Seite nicht?** Laptop und Handys müssen im selben WLAN sein, nicht im Gäste-WLAN. Das WLAN muss in Windows als „Privates Netzwerk“ eingestellt sein. Zeigt der Tisch mehrere Adressen, die andere probieren.

**Handy leer oder gewechselt?** Seite neu öffnen und denselben Namen eingeben, dann geht es am alten Platz weiter.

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

`game.js` sind die Regeln, `server.js` das Netzwerk, `public/` Handy und Tisch. Keine Pakete. Tests: `npm test`. Allein ausprobieren: sechs Tabs mit `/?1` bis `/?6`. Andere Personenzahl (2 bis 7): Umgebungsvariable `PLAYERS`.
