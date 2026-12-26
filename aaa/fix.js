// Loaded before everything else: one neem of the map stands right behind the maidan's gate, where every game begins; it moves 7 m along the wall
// (before the town reads the list, so that what you see and what you bump into stay the same).
import { MAP } from '../src/mapdata.js';
import './realmap.js';      // the real buildings of the town in place of the invented ones
const t = MAP.trees.find(([x, z]) => Math.abs(x + 19.6) < 0.1 && Math.abs(z - 69.4) < 0.1); if (t) { t[0] = -27.4; t[1] = 71.2; }
