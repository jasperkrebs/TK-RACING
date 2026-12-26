// The four boats to choose from. One class for the whole match, so the race stays fair.
// The Nacra 17 is the yardstick: everything else is given relative to it.
//   fly    how high it can lift out of the water: 1 = up on its foils, .55 = half out, .16 = it only planes
//   speed  top speed           gain / coast  how quickly it speeds up / loses speed again
//   turn   how fast it turns   push / hit    how hard the wind / a gust pushes it over
//   weight what the crew can hold against that      wave  how much the waves slow and rock it
//   knots  what the speed display shows of the speed in the game, upwind and downwind: the race is faster than life so that it
//          is fun, the number is what such a boat really does
//   own    how much of its speed counts against the wind when it leaves dirty air behind: a fast foiler makes its own wind, so its
//          dirty air trails behind it even downwind; a slow dinghy with a spinnaker blankets the boats ahead
//   deep   how well it sails straight away from the wind, 0..1 (the others are faster in a zigzag)
//   front  how hard the big front sail pulls (0: it has none)   run  drive with the wind behind without one
export const BOATS = [
  { id: 'ac40', knots: [.66, .74], own: 1, fly: 1, speed: 1.1, gain: .9, coast: .85, turn: .95, push: .92, hit: .95, weight: 1, wave: .9, front: 0, run: .3, hulls: 1 },
  { id: 'nacra17', knots: [.41, .55], own: 0.6, fly: 1, speed: 1, gain: 1, coast: 1, turn: 1, push: 1, hit: 1, weight: 1, wave: 1, front: 1, run: 0, hulls: 2 },
  { id: '49er', knots: [.39, .58], own: 0.45, fly: .16, speed: 1.04, gain: 1.4, coast: 1.25, turn: 1.2, push: 1.08, hit: 1.1, weight: 1.05, wave: 1.1, front: 1.3, run: 0, hulls: 1 },
  { id: '470', knots: [.28, .44], own: 0.35, fly: .12, speed: .88, gain: 1.1, coast: 1.15, turn: 1.1, push: .98, hit: .95, weight: 1, wave: 1.05, front: 1.1, deep: 1, run: 0, hulls: 1 },
  { id: 'imoca', knots: [.38, .62], own: 0.5, fly: .55, speed: 1.04, gain: .65, coast: .6, turn: .8, push: .88, hit: .6, weight: .95, wave: .5, front: 1.15, run: 0, hulls: 1 },
];
export const boatClass = (id) => BOATS.find((b) => b.id === id) ?? BOATS[1];
