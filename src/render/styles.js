// Three looks for the same scene. MODE picks the shader branch; colours live here.
export const STYLES = {
  print: {
    mode: 0, name: 'Woodblock', sea: 1.15, paper: .17, outline: .055,
    ink: '#14243d', fog: '#dcd3b4', fogDist: 520, light: [-.5, .75, .45], shade: '#7d8ba0',
    sea4: ['#173a66', '#2f6a95', '#86adb5', '#eee7cf'], sky: ['#31577d', '#c9ccb4', '#ead9ae'],
    land: '#3b5674', wind: '#fbf6e4',
    teams: [['Vermilion', '#cf3f2a'], ['Ochre', '#e0a030'], ['Pine', '#3d7a5c']],
  },
  toon: {
    mode: 1, name: 'Adventure', sea: .7, paper: 0, outline: .035,
    ink: '#173a52', fog: '#bdeaf2', fogDist: 800, light: [-.45, .8, .4], shade: '#86a6d8',
    sea4: ['#0a6fae', '#1290c6', '#35bfd8', '#ffffff'], sky: ['#2a8fe0', '#7cc9f2', '#d9f4f4'],
    land: '#58b368', wind: '#ffffff',
    teams: [['Red', '#f0452f'], ['Yellow', '#ffc52e'], ['Green', '#2fae66']],
  },
  living: {
    mode: 2, name: 'Living print', sea: 1.0, paper: .08, outline: .03,
    ink: '#10263c', fog: '#efc99a', fogDist: 620, light: [.35, .42, -.75], shade: '#93a0c0',
    sea4: ['#0b2f52', '#17608a', '#4fb0ae', '#fdf3dc'], sky: ['#2c5c86', '#e3b98f', '#ffd9a0'],
    land: '#5a6d8c', wind: '#fff3d6',
    teams: [['Vermilion', '#d9432b'], ['Ochre', '#eeb03c'], ['Pine', '#2f8a68']],
  },
};

// The woodblock look at three times of day, one per race.
export const MOODS = {
  morning: { ...STYLES.print, fog: '#ecd9bd', sky: ['#7f9fae', '#e3cdb2', '#f0c7a4'], sea4: ['#2a5a80', '#4a86a5', '#9fc0bd', '#f3ead2'], sun: '#dc6a45' },
  afternoon: STYLES.print,
  storm: { ...STYLES.print, fog: '#a9b0a4', fogDist: 400, sky: ['#23364f', '#6d808a', '#c2b893'], sea4: ['#0f2a4c', '#24547f', '#6f99a6', '#efe8d2'], land: '#2c4058', sun: '#a83a2c', sunK: .6 },
};
