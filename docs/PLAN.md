# TK Racing: the plan

Six people, three catamarans, one TV. The computer runs the race and the lobby. Phones are only controls.

**Status:** the style references exist (`styles/`). The game itself is not built yet.

## An evening with it

1. The computer opens the page and shows a room code and a QR code on the TV.
2. Everyone scans it or types the code, enters a name and taps "Ready". On iPhones that tap also asks for permission to use tilt.
3. Names appear on the TV. Whoever is at the computer drags them onto boats and roles, or presses "Shuffle".
4. A short practice sail, where each phone shows only its own job.
5. Three races, each with a different course, wind and sea. Most points wins.

Adding the page to the home screen is optional. Scanning the QR code is enough to play.

## On the TV

Three tall screens side by side, each seen from behind its boat. Every screen shows:

- place, wind dial, speed and sail gauge
- an arrow to the next mark, and a small course map

Things you read from the picture, not from numbers: dark patches on the water are gusts, a flapping sail is badly set, the crew leans out when they shift their weight.

## Two jobs per boat

| | Helm | Sail master |
|---|---|---|
| Holds the phone | sideways, like a steering wheel | upright, in one hand |
| Main control | turn the phone to steer | thumb slider: pull the sail in, let it out |
| Second control | none, so anyone can do it | tilt left or right to shift the crew's weight |
| Without tilt | two big buttons | slider plus two buttons |
| Together | after a capsize both shake their phones to right the boat | |

Partners swap jobs after race 1 and choose for race 3.

## Sailing, simplified

Believable to sailors, playable for everyone else.

- **Direction:** no drive within about 40° of the wind, so you have to zigzag upwind. Fastest with the wind from the side.
- **Sail:** each angle to the wind has a best sail position. The closer you are, the faster you go. The gauge shows it.
- **Heel:** gusts and a tight sail tip the boat, crew weight and letting the sail out bring it back. A little heel is fast. Too much for more than about a second and you capsize.
- **Waves:** they slow you going up and carry you going down. Rough seas also rock the boat.
- **Wind shadow:** sailing close behind another boat's sail costs you wind.
- **Help level per boat:** *Relaxed* steers gently away from dead ends and trims a little for you. *Sailor* gives no help and hides the gauge.

## Racing

- **Flying start:** a 45 second countdown while everyone is already sailing. Crossing early costs a few seconds of slow sailing, so nobody has to turn back.
- **Course limits:** as in televised catamaran racing. Leaving the area slows you until you return.
- **Marks:** pass through each gate in order. The arrow always points to the next one.
- **Contact:** boats bump and both lose speed. Real right-of-way rules can come later as an option.
- **Finish:** 3, 2 and 1 points. On a tie, the better place in the last race wins. When the first two have finished, the last boat gets 60 seconds, so nobody waits long.

| Race | Course | Wind | Sea |
|---|---|---|---|
| 1. Morning breeze | up to a mark and back | light, steady | nearly flat |
| 2. Fresh afternoon | triangle, fast side-wind legs | medium, clear gusts | choppy |
| 3. The great wave | zigzag through gates, past the giant breaker | strong, shifting | big swell |

Each race should take 3 to 4 minutes.

## How it is built

```
 phone x6                    computer + TV
 tilt, slider  --inputs-->   lobby, wind, physics, race rules
 role screen   <--status--   draws all three boats
```

- **The computer decides everything.** Phones send only their inputs, about 30 times a second. There is a single race state, so screens cannot drift apart.
- **Connection:** WebRTC between phone and computer. The room code is matched through PeerJS's free public server, which needs internet for joining. Game data then normally stays on the Wi-Fi.
- **Dropouts:** a phone that locks or reloads rejoins its own seat. Until then the boat holds course with the sail eased.
- **Hosting:** GitHub Pages, plain JavaScript modules, no build step. Three.js is stored in the repo.
- **Bots and keyboard:** any seat can be played by a bot or from the keyboard, so one person can test, and five can play.

```
index.html          choose: host or join
host/               TV: lobby, race, results
play/               phone: join, helm screen, sail screen
src/net/            rooms, messages, reconnecting
src/sim/            wind, boat physics, course, race rules (no graphics, testable)
src/render/         sea, sky, boats, effects            <- started
styles/             style references                    <- done
```

The sea uses one wave formula for both picture and physics, so boats float on exactly the water you see. That part already works.

## Risks

| Risk | What we do |
|---|---|
| Wi-Fi blocks direct connections (guest networks) | test on the real Wi-Fi in step 1; fall back to a small relay server |
| The computer is too slow for three views | test the style page on the real computer now; lower the resolution or wave detail |
| Tilt feels different between phones | "Hold it comfortably, tap to centre" before each race |
| iPhone screen flips while steering | helm screen works in either orientation |
| Two controls overwhelm someone | helm has one control only; Relaxed help level |

## Order of work

1. **Connect:** lobby, team assignment and both phone screens, with live tilt shown on the TV. *Done when six real phones move six things.*
2. **Sail:** one boat with wind, trim, heel and capsizing. *Done when it is fun without a race.*
3. **Race:** three boats, start, marks, limits and finish, plus bots.
4. **Match:** three races, points, job swap, podium.
5. **Polish:** sound, music, help levels, tuning after a family test.

Later: water cannon, more courses, right-of-way rules.
