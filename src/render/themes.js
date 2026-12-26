import { MOODS } from './styles.js';

// The places a race can be set in. All share the woodblock look; each has its own colours, skyline (shape,
// drawn in sky.js), stripe colour on the boats (ACCENT in fleet.js), things in the air (effects.js) and islands, spectators and gates (scenery.js). The host draws one at random for every race.
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const PLACES = {
  japan: { shape: 0 },
  hawaii: { shape: 1, land: '#6b5a48', sun: '#e8453a',
    morning: { tint: '#ff8f7a', fog: '#f8c3ae', sky: ['#7a5f9c', '#f39a94', '#ffc48c'], sea4: ['#1c4f7c', '#2b93a6', '#8ed6c4', '#fff0dc'] },
    afternoon: { tint: '#ffb070', fog: '#fbd3b0', sky: ['#5b6fb0', '#f5a892', '#ffd592'], sea4: ['#0f5a86', '#18a0b0', '#7edcc8', '#fff3dc'] } },
  greece: { shape: 2, land: '#a55b42', sun: '#f0a03a',
    morning: { tint: '#ffd9a8', fog: '#f3e6d4', sky: ['#2f78c4', '#a9cfe8', '#fdebd0'], sea4: ['#0f3a94', '#2264c8', '#7fb6ea', '#ffffff'] },
    afternoon: { tint: '#ffeab8', fog: '#f2ecdc', sky: ['#0f58b8', '#6fb4e6', '#fbf1da'], sea4: ['#0a2f8c', '#1557c0', '#66a6ea', '#ffffff'] } },
  norway: { shape: 3, land: '#3c4a66', sun: '#e07a4f',
    morning: { tint: '#ffb0a0', fog: '#cfc9d6', sky: ['#2a2f62', '#7f7fae', '#f0bfb8'], sea4: ['#0f3040', '#1f5a62', '#6fa59c', '#f2f6f2'] },
    afternoon: { tint: '#ffd0a8', fog: '#d8dbe0', sky: ['#36497e', '#93a6c4', '#f0dccf'], sea4: ['#0d3342', '#1c6068', '#74aca2', '#f4f8f4'] } },
  northsea: { shape: 4, land: '#64804f', sun: '#e8913c',
    morning: { tint: '#ffd68a', fog: '#ece0b8', sky: ['#8fa9a8', '#dcd8b4', '#fae0a0'], sea4: ['#3b5a50', '#64897a', '#b2c4a0', '#f8f2dc'] },
    afternoon: { tint: '#ffe7a0', fog: '#ebe8cc', sky: ['#6fa0b4', '#c8d8c8', '#f8ecc0'], sea4: ['#35584f', '#5a8a78', '#acc4a4', '#faf6e2'] } },
  caribbean: { shape: 5, land: '#2f7a50', sun: '#ff7a3c',
    morning: { tint: '#ffc98c', fog: '#f6ecc4', sky: ['#22a4cc', '#a8e2d4', '#ffe6a4'], sea4: ['#0590a0', '#1fc4be', '#a4f0d4', '#fffdf0'] },
    afternoon: { tint: '#ffe9a0', fog: '#e8f6dc', sky: ['#0a96dc', '#7cdee4', '#fff4c0'], sea4: ['#048ca4', '#12c6c4', '#96f0dc', '#fffdf0'] } },
};
export const THEMES = Object.keys(PLACES);

// The colours of a place at one of the three moods: morning, afternoon or storm.
export function themeStyle(theme, look) {
  const { morning, afternoon, ...place } = PLACES[theme] ?? PLACES.japan, base = MOODS[look], own = { morning, afternoon }[look];
  if (!morning || own) return { ...base, ...place, ...own };
  // a storm takes the colours of the day and pulls them towards the dark of the storm
  const to = (key, t) => afternoon[key].map((c, i) => mix(c, base[key][i], t));
  return { ...base, ...place, fog: mix(afternoon.fog, base.fog, .6), sky: to('sky', .5), sea4: to('sea4', .32), land: mix(place.land, base.land, .35), sun: base.sun };
}

// Draws every place once before any of them comes back, and never the same one twice in a row.
export function themeDraw(random = Math.random) {
  let bag = [], last = null;
  return () => {
    if (!bag.length) { bag = [...THEMES]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.at(-1) === last) bag.unshift(bag.pop()); }
    return (last = bag.pop());
  };
}
