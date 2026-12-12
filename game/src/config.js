// Reefchart — The Sunken Maze: shared constants, palette and level table.
// Everything is drawn with system fonts and canvas shapes; no file is loaded
// from the network and no library is used.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Board (the maze itself) and the chart panel on the right.
export const BOARD = { x: 24, y: 88, w: 884, h: 608 };
export const PANEL = { x: 928, y: 88, w: 328, h: 608 };
export const HUD_H = 72;

export const PALETTE = {
  deep: '#04141d',
  waterTop: '#0d4a63',
  waterMid: '#08374e',
  waterLow: '#052638',
  sand: '#d9c08a',
  sandDark: '#b89a63',
  sandLight: '#efdcab',
  coral: ['#e4572e', '#f2a03d', '#d94f70', '#9b5de5', '#ef476f', '#f78c6b'],
  coralDark: '#7c2d3e',
  kelp: '#2a9d6e',
  kelpDark: '#17624a',
  ink: '#eaf6f6',
  inkDim: '#9fc6c9',
  gold: '#ffd166',
  goldDeep: '#e09f3e',
  pearl: '#fff3e2',
  teal: '#2ec4b6',
  danger: '#ff5d8f',
  panel: 'rgba(6, 38, 54, 0.92)',
  panelEdge: 'rgba(46, 196, 182, 0.45)',
};

export const FONT = {
  title: '700 64px Georgia, "Times New Roman", serif',
  heading: '700 30px Georgia, "Times New Roman", serif',
  hud: '700 20px "Segoe UI", system-ui, sans-serif',
  hudSmall: '600 13px "Segoe UI", system-ui, sans-serif',
  body: '500 16px "Segoe UI", system-ui, sans-serif',
  small: '500 13px "Segoe UI", system-ui, sans-serif',
  tiny: '600 11px "Segoe UI", system-ui, sans-serif',
};

// Five charted depths. cols/rows are maze cells; the tile grid is 2n+1.
// time is the countdown in seconds, par is the step count of a clean run.
export const LEVELS = [
  { name: 'Shallows of Suma', cols: 13, rows: 9, time: 150, jellies: 1, currents: 0, pearls: 8, braid: 0.10 },
  { name: 'The Kelp Galleries', cols: 15, rows: 11, time: 175, jellies: 2, currents: 4, pearls: 10, braid: 0.12 },
  { name: 'Coral Catacombs', cols: 17, rows: 11, time: 200, jellies: 3, currents: 6, pearls: 12, braid: 0.14 },
  { name: 'The Drowned Arcade', cols: 19, rows: 13, time: 230, jellies: 4, currents: 8, pearls: 14, braid: 0.15 },
  { name: 'Heart of the Reef', cols: 21, rows: 13, time: 260, jellies: 5, currents: 10, pearls: 16, braid: 0.16 },
];

export const SHELLS_TO_OPEN = 3;
export const SCORE = { shell: 250, pearl: 50, vent: 25, secondLeft: 10, star: 300 };
export const PLAYER = { speed: 5.4, dashSpeed: 9.2, radius: 0.34, oxygenDrain: 0.55, dashDrain: 3.2 };
