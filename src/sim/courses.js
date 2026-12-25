// Course positions are in metres: u = towards the wind, c = to the right when looking at the wind.
// [u, c, facing] where facing is the direction (degrees, 0 = towards the wind, 90 = right) you pass the gate.
export const GATE_HALF = 25;   // half the width between the posts
export const START_HALF = 80;

export const RACES = [
  { id: 'morning', wind: 7.8, shift: 0, gust: .22, gusts: 3, sea: .22, countdown: 45, look: 'morning', greatWave: false,
    bounds: [-185, 400, -190, 190], gates: [[290, 0, 0], [40, 0, 180], [290, 0, 0], [0, 0, 180]] },
  { id: 'afternoon', wind: 9.4, shift: 3, gust: .36, gusts: 7, sea: .6, countdown: 35, look: 'afternoon', greatWave: true,
    bounds: [-185, 500, -190, 370], gates: [[360, 15, 0], [205, 260, 125], [20, 35, 235], [360, 15, 0], [205, 260, 125], [0, 0, 235]] },
  { id: 'storm', wind: 11, shift: 9, gust: .38, gusts: 9, sea: 1.15, countdown: 35, look: 'storm', greatWave: true,
    bounds: [-185, 620, -230, 230], gates: [[130, -85, -40], [255, 85, 45], [380, -78, -45], [495, 48, 40], [335, 100, 165], [180, -70, 225], [35, 30, 145], [255, 85, 15], [0, 0, 200]] },
];
