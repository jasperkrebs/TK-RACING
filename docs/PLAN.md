# TK Racing: the plan

Any number of people up to twelve, one to six catamarans, one TV. The computer runs the race and the lobby. Phones are only controls.

**Status:** first playable version, in the Woodblock style: lobby, phone controls, three races, points, bots and basic sounds. Tested with six simulated phones; the test on real phones and the family Wi-Fi is next.

**Test at home**

1. On the computer: open the site, choose "Computer + TV", press F for full screen. Keep that tab in front.
2. Each phone: scan the QR code, enter a name, tap Join and allow motion access.
3. Assign seats, press "Start the match", hold the phones comfortably, tap Ready.

Worth noting down: does everyone connect, does steering feel right, is anyone lost upwind, does the storm tip boats too often or too rarely?

## An evening with it

1. The computer opens the page and shows a room code and a QR code on the TV.
2. Everyone scans it or types the code, enters a name and taps "Ready". On iPhones that tap also asks for permission to use tilt.
3. Names appear on the TV. Whoever is at the computer drags them onto boats and roles, or presses "Shuffle".
   The number of boats follows the number of people (two per boat, at least two boats); + and − change it.
4. A short practice sail, where each phone shows only its own job.
5. Three races. Pick a course for each one; two wheels of fortune decide wind and sea. Most points wins.

Adding the page to the home screen is optional. Scanning the QR code is enough to play.

## On the TV

One tall screen per boat, side by side, each seen from behind. Every screen shows:

- place, wind dial, speed and sail gauge
- a large round map

Things you read from the picture, not from numbers: dark patches on the water are gusts, a flapping sail is badly set, the crew leans out when they shift their weight.

## Two jobs per boat

| | Helm | Sail master |
|---|---|---|
| Holds the phone | sideways, like a steering wheel | upright, in one hand |
| Main control | turn the phone to steer | drag the boom around the mast to set the sail's angle |
| Second control | none, so anyone can do it | tilt left or right to shift the crew's weight |
| Without tilt | two big buttons | same boom, plus two buttons to lean |
| After a capsize | shake the phone | shake the phone |

Partners swap jobs automatically after race 1 and can swap on their phone before any race.

## Sailing, simplified

Believable to sailors, playable for everyone else.

- **Direction:** no drive within about 40° of the wind, so you have to zigzag upwind. Fastest with the wind from the side.
- **Sail:** the sail is set as a real angle, 0° (along the boat) to 90° (square across).
  - The sweet spot moves as the boat turns: about 11° close to the wind, 43° with wind from the side, 88° with wind from behind.
  - Full speed there, gradually less beside it, and no push at all far off: too open and the sail only flaps, too closed and it only pushes sideways.
  - The wind decides the side. When you tack or gybe, the boom swings across, gives no push meanwhile, and slams hard if the wind is behind you.
  - Nothing shows where the sweet spot is. The crew finds it by feel: the power bar on the TV, the sail filling or flapping, and the sound.
- **Goal:** people who know real sailing should do better than people who only know racing games.
- **Apparent wind:** the arrow on the dial shows the wind the moving boat feels. It swings forward as the boat speeds up, so the sail has to come in, and out again when the boat slows down. (Softened: a quarter of the real effect, so that all sail angles stay in play.)
- **Heel:** wind tips the boat, crew weight holds it. An upright boat is fastest (up to about 30% more than a leaning one), because the whole sail stands in the wind. Past about 32° the boat falls by itself. A heeled sail spills wind. *Relaxed* softens the wind's push and the crew helps a little.
- **Steering:** the phone has two settings for the helm, *direct* (10° of turn gives 18% rudder, the default) and *calm*. The camera looks into the turn.
- **Clean turn:** a turn of more than 55° that keeps its height on the foils, or a brisk tack that never comes off them, gives a short push.
- **Crew weight:** the phone's tilt has a long range (52°). First the crew crosses the deck to the rail, then it hangs outside on the trapeze; the lever grows with distance. The boat answers a shift at once when it helps it upright, and more slowly when it does not, so a mistake can be saved.
- **Feel:** an empty sail that fills again catches with a jolt and a shove; the boat slides a little in turns; the hull bounces on the waves and slams with spray, a foam ring and sound; the picture glides between the 60 physics steps, so fast screens stay smooth.
- **Wind shadow:** up to 40 m downwind of another boat you get up to a third less wind; the screen says so.
- **Weather helm:** a heeled boat pulls towards the wind (strong in *Sailor*).
- **Foils:** the boat rises bit by bit from about 13 knots, up to 50% faster at full height, and sinks slowly. Sharp turns cost height, wide ones hardly any. Passing a gate in the air gives a short boost.
- **In irons:** a boat that stops with its bow in the wind is pushed backwards after a good second, up to about 6 knots. A brisk tack is through before that. Steering away gets it going again.
- **Flying:** in the air the boat floats like on a soft spring: it swings above its height, bobs, banks into turns, and the water falls silent. High and fast is also the edge: leaning over far or a hard rudder makes the foils hiss, and after about a second they let go. The boat crashes down, loses speed and is knocked sideways.
- **Gust blow:** a gust hits the boat with a knock, harder the stronger the wind. In a storm that capsizes good crews too; in light wind it is hardly felt.
- **Angles:** straight downwind is slow; gybing at about 140° gets there faster. Upwind about 45–50°.
- **Gusts:** uneven darker patches with fine white ripples, in the same shape on the water, on the map and in the wind (`gustReach`, `gustForce`). They form beyond the windward edge, drift down the whole course with the wind, also when it shifts, and die beyond the bottom edge; nothing appears or vanishes on the course. For a minute or so more of them come down one side. The strong ones have more than 1.6 times the wind.
- **Map:** never turns, the top gate is at the top. It zooms so that your boat and the next gate are always in view, with some water around them; other gates may be outside, then an arrow at the rim points to the one after the next. Pale wedges are the boats' dirty air.
- **Dirty air:** up to about half the wind is gone close behind a sail, for 75 m along that boat's apparent wind (`dirty`). Upwind that hits boats to leeward and behind. Downwind a slow boat blankets the ones ahead; a fast foiler leaves its dirty air behind, so the leader has the clean wind (`own` in `boats.js`).
- **Front sail:** the sail master sets it (2 s) with the wind from behind for a big push. Rolling it in takes 5 s, and towards the wind it only brakes.
- **Next gates:** the next gate is red, the one after it orange. The screen names both and says which way the course turns.
- **Marks on the water:** green start box and red line before the start, a line at the next gate, a marked course edge.
- **Waves:** they slow you going up and carry you going down. Rough seas also rock the boat.
- **Wind shadow:** sailing close behind another boat's sail costs you wind.
- **Help level per boat:** *Relaxed* steers gently away from dead ends and trims a little for you. *Sailor* gives no help and hides the gauge.

## Racing

- **Flying start:** a 40 to 60 second countdown while everyone is already sailing. Crossing early costs a few seconds of slow sailing, so nobody has to turn back.
- **Crash:** in a hard collision only the boat that had to give way capsizes, decided by the Racing Rules of Sailing: port/starboard (10), windward/leeward (11), clear astern (12), tacking (13), room at the mark (18), a boat returning to the start (21). The other boat sails on, protected for a moment. Gentle touches and the first seconds after the start only bump.
- **Gates:** count from one side only, marked by an arrowhead on the map. Coming from behind you sail round the outside; going back through undoes the gate. Hitting a pillar capsizes the boat.
- **Early start:** over the line at the gun means going back behind it and starting again.
- **Gate distance:** 300 to 1000 m on average, set in the lobby.
- **Phones:** two lines to the computer, a fast one that never repeats old data (inputs, wind) and a sure one (seats, phases). Tilt is measured against gravity, so there is nothing to calibrate. Raise `src/version.js` with every release: phones with an older copy fetch the new one themselves.
- **Boat classes:** picked in the lobby, the same for everyone (`src/sim/boats.js` for how they sail, `src/render/fleet.js` for how they look). AC40: flies early, fastest, no front sail, the crew swings the raised foil out. Nacra 17: flies, quick, the yardstick. 49er: no foils, nimble and tippy. IMOCA: heavy, lifts half out, steady in waves. The place only adds a stripe colour. 470: a light dinghy without foils, one crew on the trapeze, slower than the rest, but its round spinnaker makes straight downwind the fastest way down.
- **No arrows:** nothing in the sky or on the water tells you where to steer. A small label marks the next gate, or the side it lies on. When to turn is up to the crew.
- **Map:** never turns, the top gate is at the top. It zooms so that your boat and the next gate are always in view, with some water around them; other gates may be outside, then an arrow at the rim points to the one after the next. Pale wedges are the boats' dirty air.
- **Course limits:** as in televised catamaran racing. Leaving the area slows you until you return.
- **Marks:** pass through each gate in order. The map always shows the next one.
- **Contact:** boats bump and both lose speed. Real right-of-way rules can come later as an option.
- **Finish:** the winner gets as many points as there are boats, the next one less, and so on (3, 2, 1 with three boats). On a tie, the better place in the last race wins. The race ends 60 seconds after the second-to-last boat finishes, or 2 minutes after the first.

Before every race you pick one of four courses, then anyone (on the computer or a phone) spins two wheels:

| Course | What it is |
|---|---|
| Up and down | start into the wind, top gate, bottom gate, 2 laps |
| Triangle | start into the wind, top, side and bottom gate, 2 laps |
| Winding | reaching start, 10 gates in all directions |
| Slalom | reaching start, 11 gates, the hardest |

| Wheel | Fields |
|---|---|
| Wind | light, breeze, fresh, strong, extreme (6.6 to 12.6 m/s) |
| Waves | flat, ripples, choppy, rough, monster |

A slider in the lobby sets the distance between the gates, from 0.7 to 1.6 times the normal course. The computer remembers it. A race takes about 1.5 to 4 minutes, depending on that.

Every race is set in a place drawn at random; nobody can choose. All six come up before one repeats. The style stays woodblock, but colours, skyline, islands, boats and gates change:

| Place | Skyline and islands | Gate |
|---|---|---|
| Japan | Mount Fuji, pine islands, fishing boats | torii |
| Hawaii | Diamond Head, palm beaches, outrigger canoes | tiki posts with a flower garland |
| Santorini | caldera cliffs, white houses, blue domes, windmills | temple front |
| Lofoten | snowy peaks, red huts on stilts, northern lights | carved gable with dragon heads |
| North Sea | striped lighthouse, beach chairs, windmills, shrimp boats | two beacons with signal flags |
| Caribbean | the Pitons, bright huts, wooden sloops | painted arch with a sun |

A new place needs an entry in `src/render/themes.js` (colours), `src/render/scenery.js` (islands, boats, gate), a skyline in `src/render/sky.js` and a name in `src/text.js`.

## How it is built

```
 phone x6                    computer + TV
 tilt, slider  --inputs-->   lobby, wind, physics, race rules
 role screen   <--status--   draws every boat   
```

- **The computer decides everything.** Phones send only their inputs, about 60 times a second. There is a single race state, so screens cannot drift apart.
- **Connection:** WebRTC between phone and computer. The room code is matched through PeerJS's free public server, which needs internet for joining. Game data then normally stays on the Wi-Fi.
- **Feedback on the phone:** during a race the computer sends each phone its boat 30 times a second. Phones that cannot vibrate (iPhones) flash green or red and make a short sound.
- **Dropouts:** a phone that locks or reloads rejoins its own seat. Until then the computer takes over that seat.
- **Hosting:** GitHub Pages, plain JavaScript modules, no build step. Three.js is stored in the repo.
- **Bots and keyboard:** any seat can be played by a bot or from the keyboard, so one person can test, and five can play.

```
index.html          choose: host or join
host/               TV: lobby, race, results
play/               phone: join, helm screen, sail screen
src/net/            rooms, messages, reconnecting
src/sim/            wind, boat physics, course, race rules (no graphics, testable)
src/render/         sea, sky, boats, gates, effects
styles/             style references
```

The sea uses one wave formula for both picture and physics, so boats float on exactly the water you see. That part already works.

## Risks

| Risk | What we do |
|---|---|
| Wi-Fi blocks direct connections (guest networks) | test on the real Wi-Fi in step 1; fall back to a small relay server |
| The computer is too slow for all the views | the picture lowers its own resolution when frames take too long |
| Tilt feels different between phones | "Hold it comfortably, tap to centre" before each race |
| iPhone screen flips while steering | helm screen works in either orientation |
| Two controls overwhelm someone | helm has one control only; Relaxed help level |

## Order of work

1. **Now:** family test on real phones, then fix what gets in the way.
2. **Tuning:** steering feel, wind strength, how hard the storm is, how fast the bots are.
3. **Polish:** music, better sounds, a short practice sail for each job.

Later: water cannon, more courses, right-of-way rules.

## Wind shifts and knots

The wind rests, swings over within some seconds, mostly back across the middle, sometimes further the same way, and trembles a little; about one swing in eight goes from one end to the other. It never leaves 15 degrees to either side (30 in all). More wind: wider, more often, with stronger gusts and more coming and going.

The displays show realistic knots (`knots` in `boats.js`, `kn` in `courses.js`), while the race itself runs faster than life. Change the numbers there, not the physics.

## Looking around

Nobody can turn their head in the game, so four things help, without a control:

- The compass at the top of each picture (`drawStrip` in `host.js`): all around the boat laid out flat, with the gates, the other boats, the wind and the wedge that is too close to it.
- The view turns towards the next gate when it lies beside the picture (`GLANCE` in `world.js`). A family tester liked this a lot; for those it confuses, a button in the lobby and the V key switch it off.
- From four boats up the pictures stand in two rows (`rowsOf` in `world.js`), which makes each of them much wider.
- The helm's phone shows what lies around the boat, bow up, with the red wedge that is too close to the wind. It stays level while the phone is turned.

Nothing says when to turn or where to sail: neither a line on the water nor a signal. That judgment is the game.
