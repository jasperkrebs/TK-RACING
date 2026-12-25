// Course positions are in metres: u = towards the wind, c = to the right when looking at the wind.
// [u, c, facing] where facing is the direction (degrees, 0 = towards the wind, 90 = right) you pass the gate.
export const GATE_HALF = 21;   // half the width between the posts
export const START_HALF = 60;

export const RACES = [
  { id: 'morning', wind: 6.6, shift: 0, gust: .22, gusts: 2, sea: .22, countdown: 60, look: 'morning', greatWave: false,
    bounds: [-100, 270, -125, 125], gates: [[180, 0, 0], [20, 0, 180], [180, 0, 0], [0, 0, 180]] },
  { id: 'afternoon', wind: 8.8, shift: 3, gust: .38, gusts: 5, sea: .65, countdown: 40, look: 'afternoon', greatWave: true,
    bounds: [-100, 330, -120, 240], gates: [[230, 10, 0], [130, 165, 125], [10, 20, 235], [230, 10, 0], [130, 165, 125], [0, 0, 235]] },
  { id: 'storm', wind: 10.6, shift: 9, gust: .42, gusts: 7, sea: 1.25, countdown: 40, look: 'storm', greatWave: true,
    bounds: [-100, 400, -150, 150], gates: [[85, -55, -40], [165, 55, 45], [245, -50, -45], [320, 30, 40], [215, 65, 165], [115, -45, 225], [20, 20, 145], [165, 55, 15], [0, 0, 200]] },
];
