# TK-RACING

A family sailing race: three boats, two people per boat, one TV. The computer runs the race, phones are the controls.

- [The plan](docs/PLAN.md): how it plays, how it is built, what comes next
- `host/`: the page for the computer and TV; `play/`: the page for phones
- `src/sim/`: wind, boats and rules, tested with `npm test`
- `styles/`: the first style references

No build step. To run it locally: `python3 -m http.server`, then open <http://localhost:8000>. Phones need the published HTTPS site, because browsers only allow tilt there. Without phones, use "Add keyboard player": arrows steer and trim, A/D lean, space rights the boat.

## Schwarzmarkt

A second, separate family game lives in [`schwarzmarkt/`](schwarzmarkt/README.md): a bluffing card game for six phones and a laptop on the same Wi-Fi. It needs Node.js and does not run on GitHub Pages.
