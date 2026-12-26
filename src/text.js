// English and German, picked by each device's own language (or ?lang=de).
const lang = new URLSearchParams(location.search).get('lang') || navigator.language || 'en';
export const de = lang.toLowerCase().startsWith('de');
document.documentElement.lang = de ? 'de' : 'en';
export const L = (en, german) => (de ? german : en);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const TEAMS = [
  { name: L('Sun', 'Sonne'), color: '#cf3f2a', on: '#fff' },
  { name: L('Moon', 'Mond'), color: '#e0a030', on: '#14243d' },
  { name: L('Mountain', 'Berg'), color: '#3d7a5c', on: '#fff' },
  { name: L('Thunder', 'Donner'), color: '#70508f', on: '#fff' },
  { name: L('Blossom', 'Blüte'), color: '#e39aa2', on: '#14243d' },
  { name: L('Star', 'Stern'), color: '#3b3f4c', on: '#fff' },
];
export const ROLES = { helm: L('Helm', 'Steuer'), sail: L('Sail', 'Segel') };
export const THEME_TEXT = { japan: L('Japan', 'Japan'), hawaii: 'Hawaii', greece: 'Santorini', norway: L('Lofoten, Norway', 'Lofoten, Norwegen'), northsea: L('North Sea', 'Nordsee'), caribbean: L('Caribbean', 'Karibik') };
export const BOAT_TEXT = {
  ac40: ['AC40', L('America’s Cup. Flies early and very fast. No front sail.', 'America’s Cup. Fliegt früh und sehr schnell. Kein Vorsegel.')],
  nacra17: ['Nacra 17', L('Olympic catamaran. Flies on foils, quick to react.', 'Olympia-Katamaran. Fliegt auf Foils, reagiert schnell.')],
  '49er': ['49er', L('Olympic skiff. No foils: nimble, tippy, huge front sail.', 'Olympia-Skiff. Ohne Foils: wendig, kippelig, riesiges Vorsegel.')],
  '470': ['470', L('Olympic dinghy. Slower and forgiving, flies straight downwind under a round spinnaker.', 'Olympia-Jolle. Langsamer und gutmütig, mit rundem Spinnaker direkt vor dem Wind stark.')],
  imoca: ['IMOCA', L('The Ocean Race. Heavy and steady, slow to turn, strong in waves.', 'The Ocean Race. Schwer und ruhig, dreht langsam, stark in Wellen.')],
};
export const COURSE_TEXT = {
  updown: [L('Up and down', 'Up and Down'), L('Straight into the wind and back again. 2 laps.', 'Gegen den Wind hinauf und wieder zurück. 2 Runden.')],
  triangle: [L('Triangle', 'Dreieck'), L('Three corners, three kinds of wind. 2 laps.', 'Drei Ecken, dreimal anderer Wind. 2 Runden.')],
  winding: [L('Winding', 'Kurvenkurs'), L('10 gates in every direction.', '10 Tore in alle Richtungen.')],
  slalom: [L('Slalom', 'Slalom'), L('11 gates, the hardest one.', '11 Tore, der schwerste Kurs.')],
};
// who had to keep clear, by the number of the rule in the Racing Rules of Sailing
export const RULES = {
  10: L('Port gives way to starboard (rule 10)', 'Backbord- weicht Steuerbordbug (Regel 10)'),
  11: L('Windward boat gives way (rule 11)', 'Luv weicht Lee (Regel 11)'),
  12: L('The boat behind gives way (rule 12)', 'Wer von hinten kommt, weicht (Regel 12)'),
  13: L('Whoever tacks gives way (rule 13)', 'Wer wendet, weicht (Regel 13)'),
  18: L('Room for the boat inside (rule 18)', 'Innen am Tor bekommt Raum (Regel 18)'),
  21: L('Early starters give way (rule 21)', 'Frühstarter weichen (Regel 21)'),
};
// the five fields of the two wheels
export const WIND_TEXT = [L('Light', 'Leicht'), L('Breeze', 'Brise'), L('Fresh', 'Frisch'), L('Strong', 'Stark'), L('Extreme', 'Extrem')];
export const SEA_TEXT = [L('Flat', 'Glatt'), L('Ripples', 'Ruhig'), L('Choppy', 'Bewegt'), L('Rough', 'Rau'), L('Monster', 'Monster')];
export const HINTS = {
  leanL: L('Tipping! Lean LEFT or open the sail', 'Ihr kippt! Nach LINKS lehnen oder Segel öffnen'),
  leanR: L('Tipping! Lean RIGHT or open the sail', 'Ihr kippt! Nach RECHTS lehnen oder Segel öffnen'),
  irons: L('Facing the wind, you drift back! Turn away from it', 'Bug im Wind, ihr treibt zurück! Vom Wind wegdrehen'),
  off: L('Outside the course: turn back', 'Außerhalb der Strecke: umdrehen'),
  early: L('Too early! Go back behind the start line', 'Frühstart! Zurück hinter die Startlinie'),
  around: L('Go around the outside of the gate', 'Außen um das Tor herum'),
  giveway: L('Give way!', 'Ausweichen!'),
  shake: L('Capsized! Shake your phones!', 'Gekentert! Handys schütteln!'),
  fault: L('CRASH! Your fault. Shake!', 'CRASH! Eure Schuld. Schütteln!'),
  post: L('You hit the gate! Shake!', 'Tor gerammt! Schütteln!'),
  zigzag: L('Goal is upwind: zigzag to it', 'Ziel liegt im Wind: im Zickzack hin'),
  over: L('Over the line! Go back before the start', 'Über der Linie! Vor dem Start zurück'),
  front: L('Front sail is braking! Roll it in', 'Vorsegel bremst! Einrollen'),
  flap: L('The sail is flapping', 'Das Segel flattert'),
  level: L('Leaning! Level the boat for more wind', 'Schräglage! Richtet das Boot auf: mehr Wind'),
  shadow: L('A boat is taking your wind!', 'Ein Boot nimmt euch den Wind!'),
  ok: L('Full power!', 'Volle Kraft!'),
};
export const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const ordinal = (n) => (de ? `${n}.` : ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`);
