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
export const RACE_TEXT = {
  morning: [L('Morning breeze', 'Morgenbrise'), L('Light wind, flat sea. A sprint to the first gate, then once around the bay and a bit more. A good day to learn flying.', 'Leichter Wind, ruhige See. Ein Sprint zum ersten Tor, dann einmal um die Bucht und noch etwas weiter. Ideal, um Fliegen zu üben.')],
  afternoon: [L('Fresh afternoon', 'Frischer Nachmittag'), L('A winding course with two climbs into the wind. Dark patches with white streaks are gusts: sail through them for a boost.', 'Ein kurviger Kurs mit zwei Stücken gegen den Wind. Dunkle Flecken mit weißen Streifen sind Böen: Fahrt hindurch für mehr Tempo.')],
  storm: [L('The great wave', 'Die große Welle'), L('Strong wind and big waves: climb to the great wave, then swing down through the gates. Watch your balance!', 'Starker Wind und hohe Wellen: hinauf zur großen Welle, dann im Slalom hinunter. Achtet aufs Gleichgewicht!')],
};
export const HINTS = {
  leanL: L('Tipping! Lean LEFT or open the sail', 'Ihr kippt! Nach LINKS lehnen oder Segel öffnen'),
  leanR: L('Tipping! Lean RIGHT or open the sail', 'Ihr kippt! Nach RECHTS lehnen oder Segel öffnen'),
  irons: L('Facing the wind: turn away from it', 'Bug im Wind: vom Wind wegdrehen'),
  off: L('Outside the course: turn back', 'Außerhalb der Strecke: umdrehen'),
  early: L('Started too early! Slow for a moment', 'Frühstart! Kurz langsamer'),
  shake: L('Capsized! Shake your phones!', 'Gekentert! Handys schütteln!'),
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
