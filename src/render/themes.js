import { MOODS } from './styles.js';

// The places a race can be set in. All share the woodblock look; each has its own colours, skyline (shape,
// drawn in sky.js) and islands, boats and gates (scenery.js). The host draws one at random for every race.
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const PLACES = {
  japan: { shape: 0 },
  hawaii: { shape: 1, land: '#6b5a48', sun: '#e8553a',
    morning: { tint: '#ff9f7a', fog: '#f4d0b2', sky: ['#4a86a8', '#f0b9a2', '#ffcf9f'], sea4: ['#0f5f7d', '#2590a3', '#83cdbf', '#fbf0d8'] },
    afternoon: { tint: '#ffc98a', fog: '#efe2c0', sky: ['#2b86b5', '#a5d6d3', '#fbe3b4'], sea4: ['#0c5a86', '#1c8fae', '#7cd0c4', '#fbf3dc'] } },
  greece: { shape: 2, land: '#935643', sun: '#e2703a',
    morning: { tint: '#ffc094', fog: '#efdcc8', sky: ['#4c86ba', '#c9cfd6', '#f9d9b8'], sea4: ['#17468a', '#2f6fb8', '#84b3d8', '#f8f3e6'] },
    afternoon: { tint: '#ffe0a8', fog: '#ebe3d2', sky: ['#1f63ae', '#86bbdc', '#f5e8cf'], sea4: ['#0f3c86', '#1c60b4', '#6ea8d8', '#f8f5ea'] } },
  norway: { shape: 3, land: '#43536a', sun: '#d9683f',
    morning: { tint: '#ffb48a', fog: '#cdcdc2', sky: ['#1f3f60', '#6d97a0', '#f0c6a0'], sea4: ['#123744', '#2b6873', '#7fada6', '#ecf1e6'] },
    afternoon: { tint: '#ffd9a0', fog: '#dcdccc', sky: ['#3a6486', '#a9c0c6', '#efdfc2'], sea4: ['#123c50', '#2a6c80', '#83b2b2', '#f0f2e6'] } },
  northsea: { shape: 4, land: '#64804f', sun: '#e0693c',
    morning: { tint: '#ffc48a', fog: '#e6dcc2', sky: ['#7ba0b6', '#d6d8cc', '#f6dcb0'], sea4: ['#2e5963', '#528887', '#a6bfa9', '#f4efdd'] },
    afternoon: { tint: '#ffe0a0', fog: '#e4e4d2', sky: ['#3f83b8', '#b5d2da', '#f3ead0'], sea4: ['#27566a', '#478a92', '#a2c4b2', '#f6f2e2'] } },
  caribbean: { shape: 5, land: '#2f6b52', sun: '#f0763c',
    morning: { tint: '#ffc08c', fog: '#f3e2c2', sky: ['#4aa3c4', '#c4dccb', '#ffdcab'], sea4: ['#0d7a94', '#2aaab2', '#97e0cb', '#fffaea'] },
    afternoon: { tint: '#ffe3a8', fog: '#e4eed8', sky: ['#1f93cc', '#93dade', '#fdf0c8'], sea4: ['#08789c', '#1cb0bb', '#8ce4d2', '#fffbec'] } },
};
export const THEMES = Object.keys(PLACES);

// The colours of a place at one of the three moods: morning, afternoon or storm.
export function themeStyle(theme, look) {
  const { morning, afternoon, ...place } = PLACES[theme] ?? PLACES.japan, base = MOODS[look], own = { morning, afternoon }[look];
  if (!morning || own) return { ...base, ...place, ...own };
  // a storm takes the colours of the day and pulls them towards the dark of the storm
  const to = (key, t) => afternoon[key].map((c, i) => mix(c, base[key][i], t));
  return { ...base, ...place, fog: mix(afternoon.fog, base.fog, .75), sky: to('sky', .72), sea4: to('sea4', .5), land: mix(place.land, base.land, .5), sun: base.sun };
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
