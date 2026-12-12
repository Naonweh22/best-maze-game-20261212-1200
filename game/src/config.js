// Gloomchart tuning: every number and colour the maze, lantern and HUD use.
export const TILE = 44;
export const PANEL_W = 318;
export const MOVE_TIME = 0.13;      // seconds per tile step
export const SPRINT_TIME = 0.085;
export const LANTERN_RADIUS = 4.6;  // tiles of clear sight around the cartographer
export const WRAITH_STEP = 0.42;    // seconds per wraith tile
export const WRAITH_SIGHT = 6;      // tiles at which a wraith smells the lantern
export const TIME_PENALTY = 15;     // seconds a wraith touch adds to the run clock

export const LEVELS = [
  { name: 'The Sunken Vestibule', cols: 21, rows: 15, gates: 1, gems: 6, wraiths: 1, braid: 0.10 },
  { name: 'Choir of Wet Stone', cols: 25, rows: 17, gates: 2, gems: 8, wraiths: 2, braid: 0.12 },
  { name: "The Cartographer's Deep", cols: 29, rows: 19, gates: 2, gems: 10, wraiths: 3, braid: 0.14 },
  { name: 'Where the Maps End', cols: 33, rows: 21, gates: 3, gems: 12, wraiths: 4, braid: 0.16 },
];

export const COLORS = {
  deep: '#0a0e14', panel: '#101722', panelEdge: '#2a3850',
  floorA: '#1c2739', floorB: '#182233', floorSeen: '#141d2c',
  wallTop: '#3d5878', wallFace: '#26364e', wallEdge: '#5b7fa6', moss: '#3f7d5c',
  ink: '#e8eef7', dim: '#93a5bd', faint: '#5d708c',
  lantern: '#ffd98a', lanternCore: '#fff3cf', exit: '#5df2b0', exitDeep: '#123c2a',
  brass: '#f2b84b', gem: '#6fd3ff', wraith: '#c9b8ff', danger: '#ff7a7a',
  chalk: '#f4f7fb', trail: 'rgba(255,217,138,0.5)', mapWall: '#46618a', mapFloor: '#223350',
};

export const SCORE = { gem: 150, key: 250, gate: 300, depth: 1000, parBonus: 20 };
