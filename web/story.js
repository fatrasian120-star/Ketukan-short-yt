// "Ketukan Jam Tiga Pagi" — shot plan timed to voice.mp3 (118.67 s, 30 fps = 3560 frames). All functions are pure in the frame number.
import { M as EASE, camFromKeys, idle, blinkAt, walk, q, ramp, lerp, lerp3, clamp } from './motion.js';
export const FPS = 30, TOTAL = 3560, DECK = 6;
const PF = 6.2, smooth = EASE.smooth;
const K = (f, pos, look, fov, roll = 0, extra = {}) => ({ f, pos, look, fov, roll, ...extra });
// set: where the action happens. light key. cam keys. fp = focus point (DOF), ci = lens blur (px).
const H = [0.0, 7.45, -4.0]; // door centre
const SHOTS = [
  { id: 'wide', a: 0, b: 57, light: 'night', fp: [0, 7.5, -4], ci: 0, cam: [K(0, [6, 7.0, 13], [-1, 12, -6], 46), K(57, [3.5, 7.4, 10.5], [0, 8.2, -4], 40)] },
  { id: 'clock', a: 58, b: 104, light: 'room', fp: [41.4, 8.3, -3.28], ci: 8, cam: [K(58, [41.2, 8.2, 0.4], [41.4, 8.3, -3.28], 28), K(104, [41.35, 8.28, -0.6], [41.4, 8.3, -3.28], 26, 2)] },
  { id: 'doorPush', a: 105, b: 158, light: 'night', fp: H, ci: 7, cam: [K(105, [0.9, 7.6, 2.6], [0, 7.4, -4], 38), K(158, [0.35, 7.4, 0.4], [0.05, 7.35, -4], 34, -2)] },
  { id: 'knocks3', a: 159, b: 206, light: 'night', fp: H, ci: 8, cam: [K(159, [0.4, 7.4, 0.5], [0, 7.35, -4], 33), K(206, [0.3, 7.4, 0.0], [0, 7.35, -4], 30)] },
  { id: 'bedShock', a: 207, b: 275, light: 'room', fp: [38.75, 7.1, -1.2], ci: 8, cam: [K(207, [39.9, 7.0, 1.9], [38.75, 7.0, -1.2], 36), K(275, [39.4, 7.0, 1.2], [38.75, 7.05, -1.2], 32, -2)] },
  { id: 'intro', a: 276, b: 330, light: 'dusk', fp: [1.2, 7.3, -2], ci: 8, cam: [K(276, [0.4, 7.3, 2.2], [1.1, 7.3, -2], 36), K(330, [0.7, 7.4, 1.0], [1.2, 7.3, -2], 30)] },
  { id: 'villageEnd', a: 331, b: 400, light: 'dusk', fp: [0, 7.2, 2.5], ci: 0, cam: [K(331, [-8, 12, 14], [0, 7.2, 2.5], 42), K(400, [-6.5, 8.8, 8.5], [0, 7.4, 1.0], 38)] },
  { id: 'makam', a: 401, b: 505, light: 'golden', fp: [-46.4, 7.2, 4.6], ci: 7, cam: [K(401, [-43.6, 7.3, 8.8], [-46.4, 7.0, 4.6], 38), K(505, [-48.8, 7.3, 8.4], [-46.4, 7.1, 4.6], 32)] },
  { id: 'sandalGrv', a: 506, b: 562, light: 'golden', fp: [-45.2, 6.15, 4.4], ci: 10, cam: [K(506, [-46.6, 7.0, 8.4], [-45.4, 6.9, 4.4], 40), K(562, [-45.8, 6.7, 7.4], [-44.6, 6.6, 4.2], 34)] },
  { id: 'sandalMat', a: 563, b: 600, light: 'dusk', fp: [-0.25, 6.3, -3.35], ci: 9, cam: [K(563, [-0.1, 6.75, -1.9], [-0.25, 6.28, -3.35], 28), K(600, [-0.15, 6.55, -2.5], [-0.25, 6.28, -3.35], 22)] },
  { id: 'n1', a: 601, b: 676, light: 'room', fp: [38.75, 7.55, -1.2], ci: 9, cam: [K(601, [39.6, 7.5, 1.2], [38.75, 7.5, -1.2], 32), K(676, [39.3, 7.5, 0.7], [38.75, 7.55, -1.2], 28)] },
  { id: 'tok', a: 677, b: 735, light: 'night', fp: H, ci: 8, cam: [K(677, [0.2, 7.4, 0.5], [0, 7.35, -4], 33), K(735, [0.1, 7.4, -0.1], [0, 7.35, -4], 30)] },
  { id: 'blanket', a: 736, b: 845, light: 'room', fp: [37.9, 7.3, -2.55], ci: 8, cam: [K(736, [40.4, 9.1, 1.2], [38.0, 7.25, -2.55], 38), K(845, [39.7, 8.8, 0.6], [37.9, 7.3, -2.55], 32)] },
  { id: 'winPeek', a: 846, b: 925, light: 'night', fp: [-2.55, 7.85, -4.7], ci: 8, cam: [K(846, [-2.0, 7.9, -0.4], [-2.55, 7.85, -4.6], 30), K(925, [-2.4, 7.9, -1.4], [-2.55, 7.85, -4.6], 26)] },
  { id: 'porchEmpty', a: 926, b: 959, light: 'night', fp: [0, 7, 3], ci: 5, cam: [K(926, [-2.6, 7.9, -4.3], [0.2, 7.1, 6], 40), K(959, [-2.3, 7.88, -4.3], [0.8, 7.1, 6], 39)] },
  { id: 'porchEmpty2', a: 960, b: 1003, light: 'night', fp: [2.8, 7.2, -2.2], ci: 6, cam: [K(960, [-1.2, 6.95, -1.0], [2.5, 7.4, -2.2], 36), K(1003, [-0.5, 6.95, -0.9], [2.9, 7.5, -2.2], 33, 2)] },
  { id: 'turn', a: 1004, b: 1045, light: 'night', fp: [-2.55, 7.5, -4.7], ci: 8, cam: [K(1004, [-2.1, 7.55, -1.0], [-2.55, 7.5, -4.6], 27), K(1020, [-2.2, 7.55, -1.3], [-2.55, 7.5, -4.6], 26), K(1034, [-2.5, 7.52, -3.0], [-2.55, 7.48, -4.7], 19, 3), K(1045, [-2.5, 7.52, -3.1], [-2.55, 7.48, -4.7], 17, 3)] },
  { id: 'knockAgain', a: 1046, b: 1095, light: 'night', fp: H, ci: 8, cam: [K(1046, [0.3, 7.4, 0.4], [0, 7.35, -4], 33), K(1095, [0.2, 7.4, -0.2], [0, 7.35, -4], 30, -2)] },
  { id: 'bellKnob', a: 1096, b: 1193, light: 'night', fp: [0.41, 7.2, -3.88], ci: 11, cam: [K(1096, [0.6, 7.4, -1.5], [0.41, 7.2, -3.88], 26), K(1193, [0.5, 7.32, -2.2], [0.41, 7.15, -3.88], 22)] },
  { id: 'bellSmug', a: 1194, b: 1255, light: 'room', fp: [0.9, 7.5, -5.2], ci: 8, cam: [K(1194, [0.4, 7.5, -7.4], [0.9, 7.4, -5.2], 32), K(1255, [0.55, 7.5, -6.9], [0.9, 7.4, -5.2], 27)] },
  { id: 'bellRing', a: 1256, b: 1310, light: 'night', fp: [0.41, 7.0, -3.88], ci: 9, cam: [K(1256, [0.55, 7.3, -1.8], [0.41, 7.05, -3.88], 26), K(1310, [0.5, 7.25, -2.1], [0.41, 7.0, -3.88], 24, 4)] },
  { id: 'bellJump', a: 1311, b: 1362, light: 'room', fp: [38.15, 8.1, -2.75], ci: 6, cam: [K(1311, [40.2, 8.2, 1.0], [38.2, 8.0, -2.75], 40), K(1362, [39.8, 8.3, 0.6], [38.2, 8.1, -2.75], 38, -3)] },
  { id: 'rt1', a: 1363, b: 1435, light: 'dusk', fp: [-90, 7.5, -2.2], ci: 6, cam: [K(1363, [-90, 7.6, 2.4], [-90, 7.45, -2.2], 44), K(1435, [-90, 7.5, 1.2], [-90, 7.45, -2.2], 38)] },
  { id: 'rt2', a: 1436, b: 1517, light: 'dusk', fp: [-89.35, 7.5, -2.3], ci: 9, cam: [K(1436, [-89.0, 7.4, 0.2], [-89.35, 7.45, -2.3], 30), K(1517, [-89.2, 7.45, -0.6], [-89.35, 7.45, -2.3], 26)] },
  { id: 'pray', a: 1518, b: 1566, light: 'room', fp: [38.75, 7.5, -1.2], ci: 8, cam: [K(1518, [39.7, 7.4, 1.4], [38.75, 7.45, -1.2], 30), K(1566, [39.4, 7.4, 0.9], [38.75, 7.5, -1.2], 27)] },
  { id: 'knockFed', a: 1567, b: 1612, light: 'night', fp: H, ci: 8, cam: [K(1567, [0.4, 7.4, 0.5], [0, 7.35, -4], 33), K(1612, [0.3, 7.4, 0.0], [0, 7.35, -4], 30, 2)] },
  { id: 'belly', a: 1613, b: 1650, light: 'room', fp: [38.75, 7.3, -1.2], ci: 6, cam: [K(1613, [39.5, 7.3, 1.2], [38.75, 7.3, -1.2], 30), K(1650, [41.0, 7.5, 3.0], [38.75, 7.2, -1.2], 38)] },
  { id: 'basinPlace', a: 1651, b: 1752, light: 'night', fp: [0.6, 7.0, -2.3], ci: 6, cam: [K(1651, [1.0, 7.4, 1.4], [0.5, 7.1, -2.4], 38), K(1752, [0.9, 7.35, 0.6], [0.5, 7.1, -2.4], 33)] },
  { id: 'basinTalk', a: 1753, b: 1829, light: 'night', fp: [1.0, 7.5, -2.0], ci: 9, cam: [K(1753, [1.1, 7.4, 0.9], [1.0, 7.4, -2.0], 30), K(1789, [1.1, 7.4, 0.5], [1.0, 7.4, -2.0], 26), K(1790, [0.2, 6.75, -1.5], [0, 6.55, -2.55], 28), K(1829, [0.15, 6.7, -1.9], [0, 6.52, -2.55], 24)] },
  { id: 'slip', a: 1830, b: 1955, light: 'morning', fp: [1.2, 6.9, -2.5], ci: 5, cam: [K(1830, [2.6, 7.3, 0.8], [1.2, 7.0, -2.5], 42), K(1900, [2.4, 7.0, 0.5], [1.0, 6.7, -2.5], 38, 3), K(1955, [1.9, 6.9, -0.2], [0.9, 6.6, -2.5], 32, 4)] },
  { id: 'tired', a: 1956, b: 2070, light: 'room', fp: [38.75, 7.45, -1.2], ci: 9, cam: [K(1956, [39.8, 7.4, 1.6], [38.75, 7.4, -1.2], 30), K(2070, [39.3, 7.4, 0.9], [38.75, 7.45, -1.2], 25, -3)] },
  { id: 'teko', a: 2071, b: 2126, light: 'room', fp: [41.9, 7.15, -2.7], ci: 9, cam: [K(2071, [41.5, 7.45, -1.2], [41.9, 7.15, -2.7], 26), K(2126, [41.9, 7.5, -1.4], [41.95, 7.12, -2.7], 20)] },
  { id: 'clockTick', a: 2127, b: 2180, light: 'room', fp: [41.4, 8.3, -3.28], ci: 7, cam: [K(2127, [41.3, 8.3, -0.2], [41.4, 8.3, -3.28], 26), K(2180, [41.35, 8.3, -0.8], [41.4, 8.3, -3.28], 24)] },
  { id: 'clock259', a: 2181, b: 2262, light: 'room', fp: [41.4, 8.3, -3.28], ci: 7, cam: [K(2181, [41.4, 8.3, -0.8], [41.4, 8.3, -3.28], 24), K(2262, [41.4, 8.3, -1.5], [41.4, 8.3, -3.28], 22, 5)] },
  { id: 'clock300', a: 2263, b: 2306, light: 'room', fp: [41.4, 8.3, -3.28], ci: 6, cam: [K(2263, [41.4, 8.3, -1.5], [41.4, 8.3, -3.28], 22, 5), K(2306, [41.4, 8.3, 0.2], [41.4, 8.3, -3.28], 30, 0)] },
  { id: 'knocks', a: 2307, b: 2372, light: 'night', fp: H, ci: 8, cam: [K(2307, [0.4, 7.4, 0.4], [0, 7.35, -4], 33), K(2372, [0.2, 7.4, -0.5], [0, 7.35, -4], 28, -4)] },
  { id: 'stand', a: 2373, b: 2444, light: 'room', fp: [38.75, 7.5, -1.2], ci: 8, cam: [K(2373, [39.4, 6.7, 1.0], [38.75, 7.5, -1.2], 36), K(2444, [39.1, 6.8, 0.5], [38.75, 7.6, -1.2], 30)] },
  { id: 'breath', a: 2445, b: 2520, light: 'room', fp: [0.9, 7.5, -5.4], ci: 9, cam: [K(2445, [0.4, 7.45, -7.4], [0.95, 7.3, -5.4], 42), K(2472, [0.5, 7.45, -7.2], [0.9, 7.3, -5.4], 34), K(2520, [0.6, 7.45, -6.7], [0.9, 7.3, -5.4], 26)] },
  { id: 'knobHand', a: 2521, b: 2589, light: 'room', fp: [0.41, 7.25, -4.08], ci: 10, cam: [K(2521, [0.95, 7.5, -6.0], [0.41, 7.25, -4.08], 28), K(2589, [0.7, 7.38, -5.4], [0.41, 7.25, -4.08], 23)] },
  { id: 'cold', a: 2590, b: 2640, light: 'cold', fp: [0.9, 7.5, -5.4], ci: 9, cam: [K(2590, [0.5, 7.5, -6.8], [0.9, 7.45, -5.4], 28), K(2640, [0.6, 7.5, -6.5], [0.9, 7.45, -5.4], 24, 3)] },
  { id: 'doorOpen', a: 2641, b: 2705, light: 'room', fp: [0.15, 7.5, -5.0], ci: 7, cam: [K(2641, [0, 7.7, -0.9], [0, 7.4, -4.2], 40), K(2705, [0, 7.65, -1.6], [0.05, 7.45, -4.8], 32)] },
  { id: 'ghostReveal', a: 2706, b: 2778, light: 'night', fp: [0, 7.7, -2.2], ci: 7, cam: [K(2706, [0, 7.4, -6.4], [0, 7.5, -2.2], 38), K(2778, [0, 7.5, -5.2], [0, 7.7, -2.2], 30, -3)] },
  { id: 'ghostTall', a: 2779, b: 2870, light: 'night', fp: [0, 8.3, -2.2], ci: 8, cam: [K(2779, [0.3, 6.4, -0.8], [0, 7.4, -2.2], 46), K(2850, [0.15, 6.9, -1.2], [0, 8.7, -2.2], 40, 3), K(2870, [0.1, 7.2, -1.5], [0, 9.0, -2.2], 34, 3)] },
  { id: 'gulp', a: 2871, b: 2928, light: 'room', fp: [0.1, 7.5, -5.0], ci: 8, cam: [K(2871, [0, 7.5, -2.4], [0.1, 7.45, -5.0], 30), K(2928, [0.05, 7.5, -3.0], [0.1, 7.45, -5.0], 25)] },
  { id: 'raise', a: 2929, b: 3025, light: 'night', fp: [0, 7.6, -2.2], ci: 8, cam: [K(2929, [0, 7.5, -6.0], [0, 7.7, -2.2], 30), K(3025, [0, 7.5, -5.0], [0, 7.7, -2.2], 24, -2)] },
  { id: 'sandalIn', a: 3026, b: 3105, light: 'night', fp: [0, 7.5, -3.2], ci: 12, cam: [K(3026, [0, 7.55, -5.0], [0, 7.45, -3.2], 28), K(3105, [0, 7.52, -4.6], [0, 7.45, -3.2], 24, 2)] },
  { id: 'green', a: 3106, b: 3145, light: 'night', fp: [0, 7.5, -3.2], ci: 12, cam: [K(3106, [0, 7.5, -4.6], [0, 7.45, -3.2], 24, 2), K(3145, [0.05, 7.5, -4.2], [0, 7.45, -3.2], 20, -2)] },
  { id: 'itu', a: 3146, b: 3185, light: 'room', fp: [0.1, 7.5, -5.0], ci: 9, cam: [K(3146, [0, 7.5, -2.9], [0.1, 7.45, -5.0], 30), K(3185, [0.05, 7.5, -3.6], [0.1, 7.45, -5.0], 20, -4)] },
  { id: 'maaf', a: 3186, b: 3249, light: 'night', fp: [0, 7.6, -2.2], ci: 9, cam: [K(3186, [0, 7.5, -5.5], [0, 7.6, -2.2], 28), K(3249, [0, 7.5, -4.8], [0, 7.6, -2.2], 24)] },
  { id: 'makamFlash', a: 3250, b: 3293, light: 'golden', fp: [-45.6, 6.15, 4.9], ci: 9, cam: [K(3250, [-46.2, 6.5, 7.4], [-45.6, 6.15, 4.9], 32), K(3293, [-45.8, 6.35, 6.5], [-45.6, 6.12, 4.9], 26)] },
  { id: 'bengong', a: 3294, b: 3362, light: 'room', fp: [0.1, 7.5, -5.0], ci: 9, cam: [K(3294, [0, 7.5, -2.6], [0.1, 7.45, -5.0], 28), K(3362, [0.05, 7.5, -3.1], [0.1, 7.45, -5.0], 24)] },
  { id: 'tanya', a: 3363, b: 3417, light: 'room', fp: [0.1, 7.5, -5.0], ci: 9, cam: [K(3363, [0, 7.5, -3.0], [0.1, 7.45, -5.0], 26), K(3417, [0.05, 7.5, -3.4], [0.1, 7.45, -5.0], 23, 3)] },
  { id: 'garuk', a: 3418, b: 3484, light: 'night', fp: [0, 7.6, -2.2], ci: 9, cam: [K(3418, [0, 7.5, -5.6], [0, 7.6, -2.2], 28), K(3484, [0, 7.5, -4.9], [0, 7.6, -2.2], 24)] },
  { id: 'punch', a: 3485, b: 3559, light: 'night', fp: [0, 7.6, -2.2], ci: 9, cam: [K(3485, [0, 7.5, -5.0], [0, 7.6, -2.2], 24), K(3527, [0, 7.5, -4.6], [0, 7.6, -2.2], 21), K(3559, [0, 8.3, -9.5], [0, 7.4, -2.2], 38)] },
];
export { SHOTS };
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

// ---------- lights ----------
const NIGHT = { az: 252, el: 34, sky: '#6f86c4', ground: '#2d3a5a', hemi: 0.78, sun: '#a9c2ff', sunI: 1.5, fog: '#1a2447', fogNear: 30, fogFar: 260, skyTop: '#070d26', skyHor: '#1c2d5e', sat: 1.06, gain: '#e9f0ff', waterDeep: '#000', waterShal: '#000', glint: '#000', vig: 0.3, shadowExt: 14, moon: true };
export const LIGHTS = {
  night: NIGHT,
  room: { ...NIGHT, hemi: 0.62, sky: '#9a8f9a', ground: '#4a3a3a', gain: '#fff1de', sat: 1.1, vig: 0.34, sunI: 1.0 },
  cold: { ...NIGHT, hemi: 0.7, gain: '#d4e6ff', sat: 0.8, vig: 0.4, moon: true },
  dusk: { az: 285, el: 9, sky: '#b79ac8', ground: '#6a4c50', hemi: 1.0, sun: '#ffb36a', sunI: 2.7, fog: '#f0b88c', fogNear: 50, fogFar: 520, skyTop: '#4b4f9a', skyHor: '#ffb27a', sunDisc: '#fff0c8', sunSize: 0.004, sat: 1.15, gain: '#fff0e0', waterDeep: '#000', waterShal: '#000', glint: '#000', vig: 0.26, shadowExt: 16 },
  golden: { az: 300, el: 14, sky: '#c9a8b8', ground: '#7a6040', hemi: 1.05, sun: '#ffc27a', sunI: 2.6, fog: '#f4c898', fogNear: 60, fogFar: 600, skyTop: '#6e86c8', skyHor: '#ffc890', sunDisc: '#fff2d0', sunSize: 0.004, sat: 1.15, gain: '#fff2e2', waterDeep: '#000', waterShal: '#000', glint: '#000', vig: 0.24, shadowExt: 16 },
  morning: { az: 100, el: 28, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.4, fog: '#cadcf0', fogNear: 70, fogFar: 700, skyTop: '#4f8fe0', skyHor: '#d3e4f6', sat: 1.12, waterDeep: '#000', waterShal: '#000', glint: '#000', vig: 0.2, shadowExt: 16 },
};
const TINT = { night: '#a9b9f0', room: '#ffe2c4', cold: '#c4d8ff', dusk: '#ffd9b4', golden: '#ffe2b4', morning: '#ffffff' };
const KNL = [166, 180, 194, 688, 702, 717, 1050, 1062, 1074, 1580, 1592, 1604, 2312, 2336, 2360];
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // suspense: the picture slowly drains and tightens toward 3 AM (clock shots) and the three knocks
  if (f >= 1956 && f < 2307) { const t = ramp(f, 1956, 2300); L.vig = (L.vig ?? 0.3) + 0.32 * t; L.sat = (L.sat ?? 1) - 0.28 * t; }
  if (f >= 2307 && f < 2445) { L.vig = (L.vig ?? 0.3) + 0.3; L.sat = (L.sat ?? 1) - 0.2; }
  for (const k of KNL) { const d = f - k; if (d >= 0 && d < 9) L.vig = (L.vig ?? 0.3) + 0.3 * Math.exp(-d / 3); }
  if (f >= 2706 && f < 2930) { L.sat = (L.sat ?? 1) * 0.86; L.gain = '#dfe9ff'; }                 // ghost: cold, pale
  if (f >= 3106 && f < 3146) { L.sat = (L.sat ?? 1) * 1.3; }                                      // the green sandal pops
  if (f >= 3485 && f < 3527) L.vig = (L.vig ?? 0.3) + 0.25 * ramp(f, 3485, 3527);                 // tension before the punchline
  if (f >= 3527) { L.vig = 0.22; L.sat = (L.sat ?? 1) * 1.12; }                                     // relief
  return L;
};

// ---------- cameras ----------
const KN = [166, 180, 194, 688, 702, 717, 1050, 1062, 1074, 1580, 1592, 1604, 2312, 2336, 2360], KB = [1262, 1272, 1284]; // knock + bell kicks
const TICKS = []; for (let t = 62; t < 104; t += 30) TICKS.push(t); for (let t = 2127; t < 2180; t += 30) TICKS.push(t); for (let t = 2181; t < 2262; t += 7) TICKS.push(t);
const KICKS = [{ f: 1031, a: 0.05 }, ...KN.map((f) => ({ f, a: 0.045 })), ...KB.map((f) => ({ f, a: 0.05 })), ...TICKS.map((f) => ({ f, a: 0.012 })), { f: 1320, a: 0.06 }, { f: 1334, a: 0.04 }, { f: 2263, a: 0.07 }, { f: 2880, a: 0.04 }, { f: 3150, a: 0.06 }, { f: 3527, a: 0.025 }, { f: 1884, a: 0.05 }, { f: 1708, a: 0.04 }];
const FLASH_AT = [[276, '#fff2d8'], [401, '#ffe3a0'], [1363, '#ffd9a8'], [1830, '#ffffff'], [3250, '#ffe3a0'], [3294, '#cfe0ff']];
// automatic cuts: every narration phrase that starts inside a long shot gets its own camera angle (orbit / dolly / height change)
const PHRASE = [4, 59, 106, 179, 217, 247, 282, 317, 412, 518, 600, 633, 688, 702, 717, 736, 838, 869, 922, 960, 1004, 1046, 1092, 1264, 1363, 1443, 1526, 1570, 1614, 1658, 1753, 1778, 1830, 1910, 1961, 2030, 2073, 2127, 2189, 2273, 2313, 2337, 2360, 2379, 2446, 2472, 2591, 2644, 2706, 2781, 2876, 2931, 2982, 3030, 3075, 3109, 3148, 3186, 3214, 3243, 3301, 3331, 3367, 3418, 3485, 3528];
const VARS = [{ yaw: 30, d: 0.78, dy: 0.12, fov: 0.92, roll: 0 }, { yaw: -28, d: 1.0, dy: 0.28, fov: 1.0, roll: -2 }, { yaw: 14, d: 0.6, dy: -0.02, fov: 0.92, roll: 2 }, { yaw: -42, d: 1.08, dy: 0.5, fov: 1.04, roll: 0 }, { yaw: 22, d: 0.9, dy: -0.2, fov: 0.95, roll: -3 }];
const SOFT = new Set(['ghostReveal', 'ghostTall', 'raise', 'sandalIn', 'green', 'maaf', 'garuk', 'punch', 'gulp', 'itu', 'bengong', 'tanya', 'doorOpen', 'cold', 'breath', 'knobHand', 'bellSmug', 'stand', 'porchEmpty', 'winPeek', 'turn']);
const NOCUT = new Set(['porchEmpty', 'porchEmpty2', 'wide', 'clock', 'clockTick', 'clock259', 'clock300', 'sandalMat', 'bellKnob', 'bellRing', 'makamFlash']);
const cutsOf = (S) => { if (S._cuts) return S._cuts; if (NOCUT.has(S.id)) return (S._cuts = []);
  let pts = [S.a, ...PHRASE.filter((p) => p > S.a + 14 && p < S.b - 18), S.b + 1], out = [];
  for (let i = 0; i < pts.length - 1; i++) { out.push(pts[i]); const g = pts[i + 1] - pts[i]; if (g > 72) { const parts = Math.ceil(g / 66); for (let k = 1; k < parts; k++) out.push(pts[i] + Math.round((g * k) / parts)); } }
  return (S._cuts = out.filter((p) => p > S.a)); };
const variant = (c, v, soft) => { const [lx, ly, lz] = c.look, [px, py, pz] = c.pos; const yaw = (soft ? v.yaw * 0.28 : v.yaw) * Math.PI / 180, dd = soft ? 1 + (v.d - 1) * 0.35 : v.d, dx = px - lx, dz = pz - lz, cs = Math.cos(yaw), sn = Math.sin(yaw);
  return { ...c, look: [lx, ly + (1 - dd) * 0.28, lz], pos: [lx + (dx * cs - dz * sn) * dd, py + (soft ? v.dy * 0.4 : v.dy) + (1 - dd) * 0.28, lz + (dx * sn + dz * cs) * dd], fov: c.fov * (soft ? 1 + (v.fov - 1) * 0.5 : v.fov), roll: (c.roll || 0) + (soft ? 0 : v.roll) }; };
export const cutFramesAll = () => SHOTS.flatMap((S) => cutsOf(S));
const inRange = (f, a, b) => f >= a && f < b;
export const camAt = (f) => {
  const S = shotAt(f), si = SHOTS.indexOf(S);
  let c = camFromKeys(S.cam, f, { creep: 0.0009, kicks: KICKS });
  const cuts = cutsOf(S); let ci = 0, lastCut = S.a; for (const k of cuts) if (f >= k) { ci++; lastCut = k; }
  if (ci > 0) c = variant(c, VARS[(si + ci - 1) % VARS.length], SOFT.has(S.id));
  // transitions: punch-in + chroma pop on every cut and shot change; coloured flashes on time jumps
  const since = f - lastCut, ex = Math.exp(-since / 5);
  if (since < 14) { c.fov *= 1 + (ci % 2 ? 0.07 : 0.045) * ex; c.chroma = Math.max(c.chroma || 0, 0.011 * Math.exp(-since / 3)); }
  let fl = 0, fc = '#ffffff';
  for (const [s0, col] of FLASH_AT) if (f >= s0 && f < s0 + 6) { fl = Math.max(fl, (1 - (f - s0) / 6) * 0.85); fc = col; }
  if (inRange(f, 2263, 2268)) { fl = Math.max(fl, (1 - (f - 2263) / 5) * 0.9); fc = '#ff9a8a'; }
  if (inRange(f, 3146, 3149)) { fl = Math.max(fl, 0.4 * (1 - (f - 3146) / 3)); fc = '#ffffff'; }
  c.flash = fl; c.fcol = fc; c.shadowAt = S.fp;
  // chroma on impacts
  for (const k of [...KN, ...KB, 1031, 1320, 2263, 3150, 1884, 2880]) { const d = f - k; if (d >= 0 && d < 8) c.chroma = Math.max(c.chroma || 0, 0.018 * Math.exp(-d / 3)); }
  if (inRange(f, 2706, 2760)) c.chroma = Math.max(c.chroma || 0, 0.006 + 0.004 * Math.sin(f * 0.4));
  // lights-out flicker between knocks ("Tok. ... Tok. ... Tok.") + a fade-in at the very start
  let dk = 0;
  for (const [a, b2] of [[171, 177], [185, 191], [693, 699], [707, 713], [2318, 2327], [2342, 2351], [2366, 2373]]) if (f >= a && f < b2) dk = Math.max(dk, 0.88 * Math.sin(Math.PI * (f - a) / (b2 - a)) ** 0.5);
  if (f < 8) dk = Math.max(dk, 1 - f / 8);
  c.dark = dk;
  return c;
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); return { focus: dist(C.pos, S.fp), cinf: S.ci, near: 1 }; };

// ---------- world state ----------
const kn = (f, list, amp = 0.03) => { let s = 0; for (const k of list) { const d = f - k; if (d >= 0 && d < 14) s += amp * Math.exp(-d / 4) * Math.sin(d * 2.4); } return s; };
const decay = (f, k, amp, fr = 0.8, len = 40) => { const d = f - k; return d >= 0 && d < len ? amp * Math.exp(-d / 12) * Math.sin(d * fr) : 0; };
export const worldAt = (f) => {
  const S = shotAt(f), id = S.id;
  const exterior = ['wide', 'doorPush', 'knocks3', 'intro', 'villageEnd', 'sandalMat', 'tok', 'winPeek', 'porchEmpty', 'porchEmpty2', 'turn', 'knockAgain', 'bellKnob', 'bellRing', 'knockFed', 'basinPlace', 'basinTalk', 'slip', 'knocks', 'doorOpen', 'ghostReveal', 'ghostTall', 'raise', 'sandalIn', 'green', 'maaf', 'garuk', 'punch'].includes(id);
  const W = { night: ['night', 'room', 'cold'].includes(S.light), light: S.light, door: 0, doorShake: 0, bell: f >= 1130 ? EASE.back(ramp(f, 1130, 1152)) : 0, bellSwing: 0, blanket: 0, blanketTilt: 0, clockMin: 180, basin: 0, basinY: 0, basinTilt: 0, puddle: 0,
    sandalMat: f < 3026, sandalHeld: null, sandalGrave: null, tekos: false, plate: false, hand: null, lamps: { porch: exterior ? 16 : 0, house: 7, bed: 0, rt: 0 } };
  if (f >= 2643) W.door = smooth(ramp(f, 2643, 2700));
  W.doorShake = kn(f, KN, 0.03) * (f >= 2300 && f < 2380 ? 1.6 : 1);
  if (W.bell > 0) W.bellSwing = 0.06 * Math.sin(f * 0.1) + [1580, 1592, 1604, 2312, 2336, 2360, 1130].reduce((a, k) => a + decay(f, k, 0.5, 0.7), 0) + (id === 'bellRing' ? 0.9 * Math.exp(-(f - 1256) / 30) * Math.sin(f * 0.75) : 0) + (id === 'doorOpen' ? 0.4 * Math.sin(f * 0.6) * Math.exp(-(f - 2643) / 40) : 0);
  const inBed = ['clock', 'bedShock', 'n1', 'blanket', 'bellJump', 'pray', 'belly', 'tired', 'teko', 'clockTick', 'clock259', 'clock300', 'stand'].includes(id);
  if (inBed) W.lamps.bed = 12;
  if (id === 'rt1' || id === 'rt2') W.lamps.rt = 18;
  if (['pray', 'belly'].includes(id)) W.plate = true;
  if (['teko', 'tired', 'clockTick', 'clock259', 'clock300', 'stand'].includes(id)) W.tekos = true;
  if (id === 'blanket') W.blankLen = 1.05 + 0.58 * smooth(ramp(f, 752, 805));
  if (id === 'bellJump') { const fl = smooth(ramp(f, 1318, 1342)); W.blanket = 0.5 * (1 - fl); W.blanketTilt = 1.1 * fl; W.blanketDx = 1.7 * fl; W.blanketDy = -0.45 * fl; }
  if (id === 'clock') W.clockMin = 180 + (f - 58) / 1800;
  if (id === 'clockTick') W.clockMin = 178.5 + (f - 2127) / 1800;
  if (id === 'clock259') W.clockMin = 179 + 0.96 * smooth(ramp(f, 2181, 2262));
  if (id === 'clock300') W.clockMin = 180 + (f - 2263) / 3600;
  if (f >= 1651 && f < 1960) { W.basin = 1; const t = smooth(ramp(f, 1668, 1712)); W.basin = lerp(0.72, 1, t); W.basinX = lerp(0.42, 0, t); W.basinZ = lerp(0.5, 0, t); W.basinY = f < 1712 ? lerp(0.5, 0, EASE.easeIn(ramp(f, 1668, 1712))) + 0.3 * Math.sin(Math.PI * ramp(f, 1668, 1712)) : 0.04 * Math.exp(-(f - 1712) / 4) * Math.abs(Math.sin((f - 1712) * 0.8)); }
  if (f >= 1884 && f < 1960) { W.basinTilt = 1.3 * smooth(ramp(f, 1884, 1894)); W.puddle = smooth(ramp(f, 1884, 1915)); }
  if (id === 'sandalIn') W.sandalHeld = { x: 0, y: 7.4 + 0.01 * Math.sin(f * 0.1), z: -3.1 + 0.25 * (1 - smooth(ramp(f, 3026, 3060))), rx: 0.95, ry: 0.5 + (f - 3026) * 0.006, rz: 0, s: 1.15 };
  if (id === 'green') W.sandalHeld = { x: 0, y: 7.4, z: -3.0, rx: 0.95, ry: 0.5 + (f - 3026) * 0.006, rz: 0, s: 1.15 };
  if (f >= 478 && f < 3100 && ['makam', 'sandalGrv', 'sandalMat', 'makamFlash'].includes(id) && id !== 'sandalMat') { const k = ramp(f, 478, 496), hop = f >= 496 ? 0.09 * Math.exp(-(f - 496) / 4) * Math.abs(Math.sin((f - 496) * 0.7)) : 0; W.sandalGrave = { x: lerp(-46.2, -45.6, k), y: 6.1 - 0.06 * k + 0.55 * Math.sin(Math.PI * k) + hop, z: lerp(4.5, 4.9, k), ry: 0.6 + 7 * k, s: 1.5 }; }
  if (id === 'makamFlash') W.sandalGrave = { x: -45.6, y: 6.04, z: 4.9, ry: 0.6, s: 1.5 };
  if (id === 'bellKnob') { const tin = smooth(ramp(f, 1100, 1124)), tout = smooth(ramp(f, 1142, 1172)), k = tin * (1 - tout); W.hand = { x: lerp(1.5, 0.5, k), y: lerp(7.9, 7.28, k), z: lerp(-2.6, -3.82, k), ry: Math.PI }; if (k < 0.01) W.hand = null; }
  if (id === 'teko') { const t1 = smooth(ramp(f, 2078, 2098)), t2 = smooth(ramp(f, 2100, 2120)); W.tekoTilt = [1.0 * t1, 0.95 * t2]; }
  if (id === 'knobHand') { const t = smooth(ramp(f, 2528, 2570)); W.hand = { x: lerp(0.95, 0.43, t), y: lerp(7.5, 7.26, t), z: lerp(-5.0, -4.2, t), ry: 0 }; }
  return W;
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const gait = (d, stride = 0.7) => q((d / (2 * stride)) % 1, 2);
const talk = (f, a, b, closed, open) => (f >= a && f < b && Math.sin(f * 2.1) + 0.6 * Math.sin(f * 3.7) > -0.15 ? open : closed);
const makamPos = (f) => { let x, z = 4.6, w = false; if (f < 440) { x = lerp(-49.6, -46.4, smooth(ramp(f, 401, 440))); w = f > 401; } else if (f < 472) x = -46.4; else { x = -46.4 + 0.034 * (f - 472); z = 4.6 - 1.0 * smooth(ramp(f, 472, 540)); w = true; } return { x, z, w }; };
const BED_S = [38.75, 6.2, -1.2], BED_B = [38.15, 6.82, -2.75], DOOR_IN = [0.9, PF, -5.3], GHOST = [0, PF, -2.2];
export const actorsAt = (f, T) => {
  const S = shotAt(f), id = S.id, out = [], tint = TINT[S.light], I = (s) => { const i = idle(f, s); return { bob: q(i.bob, 3), tilt: q(i.tilt, 1), headTilt: q(i.headTilt, 1) }; };
  const budi = (o, pos, extra = {}) => { const { pj, ...rest } = o; out.push(R(T, pj ? 'budiPJ' : 'budi', { seed: 5, blink: blinkAt(f, 5), ...I(5), ...rest }, pos, { s: 0.8, tint, ...extra })); };
  const ghost = (o, pos = GHOST, extra = {}) => out.push(R(T, 'ghost', { seed: 8, blink: blinkAt(f, 8), expr: 'neutral', ...I(8), bob: q(0.012 * Math.sin(f * 0.07), 3), sway: q(Math.sin(f * 0.09), 2), ...o }, pos, { s: 1.05, tint: '#e6ecff', ...extra }));
  const rt = (o, pos, extra = {}) => out.push(R(T, 'rt', { seed: 12, blink: blinkAt(f, 12), ...I(12), ...o }, pos, { s: 0.8, tint, ...extra }));
  const lk = (s, w = 0.8) => q(Math.sin((f - s) * 0.17) * w, 1);
  switch (id) {
    case 'bedShock': budi({ pj: 1, expr: f < 217 ? 'nervous' : 'shock', look: lk(207, 0.4), headTilt: f >= 247 && f < 270 ? q(7 * Math.sin((f - 247) * 0.9), 1) : 0 }, BED_S); break;
    case 'n1': budi({ pj: 1, expr: 'nervous', look: q(-0.6 + 0.15 * Math.sin(f * 0.2), 1) }, BED_S); break;
    case 'blanket': { const k = ramp(f, 752, 805); budi({ pj: 1, expr: f > 815 ? 'smile_closed' : 'nervous', blink: f > 812 ? 1 : blinkAt(f, 5), bob: 0, look: k > 0.9 && f <= 812 ? lk(800, 0.6) : 0 }, [38.8, 6.92, -2.55], { roll: 1.43 }); break; }
    case 'bellJump': { const h = f >= 1318 ? 0.95 * Math.sin(Math.PI * ramp(f, 1318, 1340)) : 0; budi({ pj: 1, expr: f >= 1318 ? 'shock' : 'nervous', L: f >= 1318 && f < 1345 ? 'up' : 'hang', R: f >= 1318 && f < 1345 ? 'up' : 'hang', look: 0 }, [BED_B[0], BED_B[1] + h, BED_B[2]]); break; }
    case 'pray': { const eat = f >= 1541, mk = eat ? 0.5 + 0.5 * Math.sin((f - 1541) * 0.55) : 0; budi({ pj: 1, expr: !eat ? 'smile_closed' : (Math.floor((f - 1541) / 4) % 2 ? 'smile_closed' : 'lick'), blink: !eat ? 1 : blinkAt(f, 5), L: !eat ? 'cross' : 'belly', R: !eat ? 'cross' : 'mix', mixA: 'hang', mixB: 'lift', mixK: q(mk, 2), headTilt: eat ? q(3 * Math.sin((f - 1541) * 0.55), 1) : 0 }, BED_S); break; }
    case 'belly': budi({ pj: 1, expr: 'relief_open', L: 'belly', R: 'belly', tilt: q(2 * Math.sin(f * 0.3), 1) }, BED_S); break;
    case 'tired': budi({ pj: 1, expr: 'neutral', blink: 0.5, headTilt: q(7 + 3 * Math.sin(f * 0.05), 1), look: 0 }, BED_S); break;
    case 'stand': budi({ pj: 1, expr: 'stern', L: 'cross', R: 'cross', look: 0.3 }, [BED_S[0], BED_S[1] + 0.03 * smooth(ramp(f, 2385, 2420)), BED_S[2]]); break;
    case 'intro': { const t = smooth(ramp(f, 276, 306)), x = lerp(-0.9, 1.2, t), mv = f < 306; budi({ expr: 'grin', L: mv ? 'hang' : 'wave', wv: q((f * 0.35) % 6.283, 1), step: mv ? gait(x + 0.9) : 0 }, [x, PF, -2.0]); break; }
    case 'villageEnd': { const t = smooth(ramp(f, 331, 396)), z = lerp(7.2, 2.2, t), mv = f < 396; budi({ expr: 'smile', step: mv ? gait(7.2 - z) : 0 }, [0.0, DECK, z]); break; }
    case 'makam': { const P = makamPos(f), w = walk(f, 401, 1.1, 0.7), still = f >= 440 && f < 472; budi({ expr: 'smile_closed', L: still ? 'cross' : 'hang', R: still ? 'cross' : 'hang', step: P.w && !still ? q(w.phase, 2) : 0, headTilt: q(14 * Math.sin(Math.PI * ramp(f, 444, 470)), 1), tilt: q(still ? 5 * Math.sin(Math.PI * ramp(f, 444, 470)) : 0, 1), look: P.w && !still ? 0.5 : 0.1 }, [P.x, PF - 0.14, P.z]); break; }
    case 'sandalGrv': { const P = makamPos(f), w = walk(f, 401, 1.1, 0.7); budi({ expr: 'neutral', step: q(w.phase, 2), facing: 1, look: 0.5 }, [P.x, PF - 0.14, P.z]); break; }
    case 'sandalMat': { const t = smooth(ramp(f, 563, 590)), x = lerp(2.7, 0.95, t), mv = f < 590; budi({ expr: mv ? 'neutral' : 'nervous', step: mv ? gait(2.7 - x) : 0, look: 0 }, [x, PF, -2.6]); break; }
    case 'winPeek': budi({ expr: 'nervous', look: lk(846, 0.8) }, [-2.55, PF + 0.12, -4.75]); break;
    case 'turn': { const t = smooth(ramp(f, 1018, 1032)); budi({ expr: f >= 1030 ? 'shock' : 'nervous', look: q(-0.9 + 1.8 * t, 1), facing: q(-1 + 2 * t, 1) }, [-2.55, PF + 0.12, -4.75]); break; }
    case 'bellSmug': budi({ expr: 'smile', L: 'cross', R: 'cross', look: 0.4 }, DOOR_IN); break;
    case 'rt1': { const t = smooth(ramp(f, 1363, 1400)), x = lerp(-93.4, -90.7, t), mv = f < 1400; budi({ expr: mv ? 'neutral' : 'nervous', step: mv ? gait(x + 93.4) : 0, look: 0.6 }, [x, 6.3, -2.2]); } rt({ expr: 'smile', R: 'hip', look: -0.5 }, [-89.35, 6.3, -2.3]); break;
    case 'rt2': rt({ expr: f < 1481 ? talk(f, 1443, 1481, 'smile_closed', 'laugh') : talk(f, 1481, 1517, 'smile', 'grin'), blink: f < 1481 ? 1 : blinkAt(f, 12), L: f < 1481 ? 'cross' : 'belly', R: f < 1481 ? 'cross' : 'belly', tilt: q(2 * Math.sin(f * 0.2), 1) }, [-89.35, 6.3, -2.3]); break;
    case 'basinPlace': { const t = smooth(ramp(f, 1668, 1712)), w = walk(f, 1668, 1.0, 0.7); budi({ expr: f < 1712 ? 'smile' : 'grin', L: f < 1712 ? 'cross' : 'hip', R: f < 1712 ? 'cross' : 'hip', step: f >= 1668 && f < 1712 ? q(w.phase, 2) : 0, look: -0.4 }, [lerp(1.0, 0.72, t), PF, -2.0]); break; }
    case 'basinTalk': if (f < 1790) budi({ expr: 'smile', R: 'up', look: 0.2 }, [1.0, PF, -2.0]); break;
    case 'slip': {
      const w = walk(f, 1830, 1.3, 0.7), x = Math.max(1.0, 2.0 - w.dist); let roll = 0, y = PF, ex = 'smile'; const step = f < 1878 ? q(w.phase, 2) : 0;
      if (f >= 1878) { const t = ramp(f, 1878, 1896); roll = 88 * EASE.easeOut(t); y = PF + 0.35 * Math.sin(Math.PI * t) * (1 - t * 0.3); ex = 'shock'; }
      if (f >= 1910) ex = 'nervous';
      budi({ pj: 1, expr: ex, step, look: -0.4 }, [x, y, -2.45], { roll: q((roll * Math.PI) / 180, 2) }); break;
    }
    case 'breath': { const b = 1 + 0.045 * Math.sin(ramp(f, 2455, 2495) * Math.PI); const tw = smooth(ramp(f, 2445, 2470)), bx_ = lerp(1.6, DOOR_IN[0], tw); budi({ expr: 'stern', step: f < 2470 ? gait(1.6 - bx_) : 0, look: 0.3 }, [bx_, DOOR_IN[1], DOOR_IN[2]], { s: 0.8 * b }); break; }
    case 'cold': budi({ expr: 'nervous', tilt: q(2.5 * Math.sin(f * 1.6), 1), look: 0 }, DOOR_IN); break;
    case 'doorOpen': if (f >= 2655) budi({ expr: f > 2680 ? 'shock' : 'nervous', look: 0 }, [0.15, PF, -5.0]); break;
    case 'gulp': budi({ expr: 'nervous', bob: q(f >= 2893 && f < 2905 ? -0.012 : 0, 3), look: 0 }, [0.1, PF, -5.0]); break;
    case 'itu': budi({ expr: 'shock', look: 0, tilt: q(1.5 * Math.sin(f * 0.9), 1) }, [0.1, PF, -5.0]); break;
    case 'bengong': budi({ expr: 'neutral', blink: f > 3300 && f < 3316 ? 0.5 : blinkAt(f, 5), look: 0 }, [0.1, PF, -5.0]); break;
    case 'tanya': budi({ expr: talk(f, 3367, 3410, 'nervous', 'whistle'), headTilt: q(8 * smooth(ramp(f, 3367, 3395)), 1), look: 0 }, [0.1, PF, -5.0]); break;
    case 'ghostReveal': ghost({}); break;
    case 'ghostTall': ghost({}, GHOST, { s: 1.3 }); break;
    case 'raise': { const a = smooth(ramp(f, 2940, 3012)); ghost({ R: 'raise', armK: q(a, 2), lift: q(a, 2), expr: 'neutral' }); break; }
    case 'sandalIn': case 'green': ghost({ expr: 'nervous' }, [GHOST[0], GHOST[1], GHOST[2] + 0.6]); break;
    case 'maaf': ghost({ expr: (f < 3206 || f >= 3243) ? talk(f, f < 3206 ? 3186 : 3243, f < 3206 ? 3206 : 3300, 'nervous', 'whistle') : 'nervous', R: 'cheek', look: 0.3, headTilt: q(4 + 2 * Math.sin(f * 0.1), 1) }); break;
    case 'garuk': ghost({ expr: 'nervous', R: Math.floor(f / 4) % 2 ? 'temple' : 'cheek', swirl: q((f * 0.3) % 6.283, 1), headTilt: q(5 * Math.sin(f * 0.25), 1) }); break;
    case 'punch': ghost({ expr: f >= 3541 ? 'smile_closed' : (f < 3512 ? talk(f, 3485, 3512, 'neutral', 'whistle') : talk(f, 3527, 3541, 'neutral', 'whistle')), headTilt: f >= 3527 ? 6 : 0, R: f >= 3527 ? 'hip' : 'hang' }); break;
  }
  return out;
};

// ---------- 2D effects ----------
const FXP = (key, draw, c, s, [px, py] = [300, 500], extra = {}) => ({ key, draw, x: c[0] - (px - 300) * 0.00225 * s, y: c[1] - (975 - py) * 0.00225 * s, z: c[2], s, blob: false, shadow: false, order: 5, ...extra });
const SFX_TEXT = true; // comic onomatopoeia ("TOK!", "KRING!", ...) are effects, not captions; set false to remove them
export const fxAt = (f, T) => {
  const S = shotAt(f), id = S.id, out = [], a = S.a, n = S.b - S.a, u = (f - a) / n;
  const P = (k, d, c, s, o, e) => out.push(FXP(k, d, c, s, o, e));
  const pulse = (t0, len) => (f >= t0 && f < t0 + len ? q((f - t0) / len, 2) : null);
  const mark = (kind, t0, len, c, s = 0.8) => { const t = pulse(t0, len); if (t !== null) P('mk' + kind + t, (p) => T.fxMark(p, kind, t), c, s, [300, 520]); };
  const text = (str, t0, len, c, col, s = 0.8) => { if (!SFX_TEXT) return; const t = pulse(t0, len); if (t !== null) P('tx' + str + t, (p) => T.fxText(p, str, t, col), c, s, [300, 520]); };
  const spark = (t0, len, c, s = 0.8, col = '#fff6b0') => { const t = pulse(t0, len); if (t !== null) P('sk' + col + t, (p) => T.fxSpark(p, t, col), c, s); };
  const dust = (t0, len, c, s = 0.8, col = '#e8dcc4') => { const t = pulse(t0, len); if (t !== null) P('du' + t + col, (p) => T.fxDust(p, t, col), c, s, [300, 520]); };
  const sweat = (c, s = 0.5) => P('sw' + (f % 20 < 10), (p) => T.fxDrip(p), [c[0], c[1] - ((f % 30) / 30) * 0.12, c[2]], s);
  const leaves = (x0, x1, y, z, cnt = 3, col = '#8db04a') => { for (let i = 0; i < cnt; i++) { const k = (u * 1.2 + i / cnt) % 1; P('lf' + i + col, (p) => T.fxLeaf(p, col), [lerp(x0, x1, k), y - k * 0.9 + Math.sin(k * 9 + i) * 0.12, z - i * 0.35], 0.28, [300, 500], { roll: q(k * 9 + i, 1) }); } };
  const bat = (x0, x1, y, z, k0 = 0) => { const k = clamp((u + k0) % 1, 0, 1); P('bt', (p) => T.fxBat(p, q(f * 0.05, 2)), [lerp(x0, x1, k), y + Math.sin(k * 8) * 0.8, z], 0.5, [300, 510], { roll: q(Math.sin(k * 8) * 0.3, 2) }); };
  const fog = (c, s = 1.4, col = '#c9d8ff') => { const k = q((((f - a) / 90) % 1), 2); P('fg' + k, (p) => T.fxDust(p, k, col), c, s, [300, 520]); };
  const burst = (t0, len, c, col, s = 0.8, r = 9) => { const t = pulse(t0, len); if (t !== null) P('bs' + col + t, (p) => T.fxBurst(p, t, col, r, 30, 200), c, s, [250, 250]); };
  const ring = (t0, len, c, s = 0.6) => { const t = pulse(t0, len); if (t !== null) P('rg' + t, (p) => T.fxRing(p, t), c, s); };
  const BH = (x, y, z) => [x + 0.45, y + 1.9, z]; // above a Budi head
  const DB = [0.1, PF, -5.0], GH = [0, PF, -2.2], BB = BED_B;
  // --- knocks on the door: impact burst + dust + onomatopoeia
  if (['knocks3', 'tok', 'knockAgain', 'knockFed', 'knocks'].includes(id)) for (const k of KN) if (f >= k && f < k + 14) {
    burst(k, 7, [0.05, 7.7, -3.6], '#fff3b0', 0.7); dust(k + 1, 13, [0.0, 8.25, -3.75], 0.42, '#d9cfb8'); text(id === 'knocks' ? 'TOK!' : 'TOK', k, 14, [0.6, 8.05, -3.5], id === 'knocks' ? '#ff7a6a' : '#ffe27a', id === 'knocks' ? 0.8 : 0.62);
  }
  // --- scene by scene
  switch (id) {
    case 'wide': bat(-7, 9, 13, -6, 0); bat(6, -8, 14.5, -8, 0.4); bat(-3, 8, 12, -5, 0.7); break;
    case 'clock': for (const t0 of [62, 92]) ring(t0, 9, [41.4, 8.3, -3.2], 0.5); break;
    case 'doorPush': leaves(-1.4, 1.6, 8.3, -0.6, 4); dust(120, 20, [0.0, 8.25, -3.75], 0.4, '#d9cfb8'); break;
    case 'bedShock': mark('!', 217, 22, BH(38.75, PF, -1.2), 0.9); mark('!', 247, 22, BH(38.75, PF, -1.2), 0.9); if (f >= 247) sweat([39.2, 7.5, -1.2]); break;
    case 'intro': spark(300, 20, [1.9, 8.1, -2.0], 0.7); spark(318, 12, [0.6, 8.3, -2.0], 0.5); leaves(2.4, -1.4, 8.8, -1.0, 3, '#c98a3a'); break;
    case 'villageEnd': leaves(5, -4, 9.6, 6, 4, '#c98a3a'); bat(-8, 8, 12, 0, 0.2); break;
    case 'makam': for (let i = 0; i < 7; i++) if (f >= 448 && f < 482) { const t = (((f - 448) / 34) + i / 7) % 1; P('pt' + i, (p) => T.fxLeaf(p, i % 2 ? '#ef8fa6' : '#fff2e0'), [-46.2 + 0.12 * i - 0.25 * t, 7.1 - t * 0.95, 4.65], 0.17, [300, 500], { roll: q(t * 7 + i, 1) }); } spark(472, 20, [-45.7, 6.7, 4.9], 0.6, '#ffe9b0'); dust(478, 14, [-46.0, 6.15, 4.5], 0.5, '#d9c9a8'); break;
    case 'sandalGrv': { for (let k = 506; k < 560; k += 14) dust(k, 12, [makamPos(k).x, 6.2, makamPos(k).z], 0.5); spark(520, 22, [-45.6, 6.5, 4.9], 0.7, '#8dffb0'); break; }
    case 'sandalMat': mark('?', 578, 22, [1.35, 8.1, -2.6], 0.8); spark(565, 20, [-0.25, 6.6, -3.35], 0.5, '#8dffb0'); break;
    case 'n1': sweat([39.2, 7.45, -1.2]); mark('?', 640, 22, BH(38.75, PF, -1.2), 0.8); break;
    case 'blanket': if (f >= 815) P('zz', (p) => T.fxZ(p, q(((f - 815) / 60) % 1, 2)), [37.4, 7.9, -2.4], 0.8, [300, 500]); else sweat([37.9, 7.45, -2.4]); break;
    case 'winPeek': mark('?', 870, 24, [-2.0, 8.8, -4.7], 0.8); break;
    case 'porchEmpty': case 'porchEmpty2': bat(-6, 8, 8.8, 5, 0); leaves(-2, 4, 8.0, 2, 4); break;
    case 'turn': mark('!', 1036, 9, [-2.0, 8.5, -4.7], 0.9); break;
    case 'bellKnob': spark(1136, 22, [0.5, 7.2, -3.7], 0.7, '#ffe08a'); spark(1170, 18, [0.35, 7.3, -3.7], 0.5, '#ffe08a'); break;
    case 'bellSmug': spark(1205, 16, [1.2, 8.0, -5.3], 0.6, '#ffffff'); break;
    case 'bellRing': for (const k of [1262, 1272, 1284]) text('KRING', k, 10, [0.85, 7.7, -3.5], '#ffd54a', 0.7); break;
    case 'bellJump': mark('!', 1318, 14, BH(38.15, BB[1], -2.75), 1.0); { const t = pulse(1318, 22); if (t !== null) P('sp' + t, (p) => T.fxSpeed(p, t), [38.15, 8.0, -2.9], 1.2, [300, 500], { order: 2 }); } dust(1340, 14, [38.15, 6.9, -2.2], 0.9); break;
    case 'rt1': sweat([-90.4, 8.2, -2.15]); mark('?', 1385, 24, [-90.2, 8.6, -2.2], 0.7); break;
    case 'rt2': if (f < 1481) spark(1440, 36, [-89.2, 8.5, -2.3], 0.9, '#fff6b0'); else { spark(1486, 14, [-89.0, 8.3, -2.3], 0.7, '#ffd0a0'); spark(1500, 14, [-89.7, 8.2, -2.3], 0.6, '#ffd0a0'); } break;
    case 'pray': if (f < 1541) spark(1520, 22, [38.75, 8.2, -1.2], 0.8, '#fff6b0'); else spark(1545, 20, [39.3, 7.6, -1.2], 0.8, '#ffd0a0'); break;
    case 'belly': spark(1620, 14, [39.4, 7.6, -1.2], 0.8, '#ffe0a0'); spark(1634, 14, [38.1, 7.5, -1.2], 0.7, '#ffe0a0'); text('GLEK', 1626, 18, [39.5, 8.4, -1.2], '#ffe27a', 0.6); break;
    case 'basinPlace': dust(1708, 16, [0.0, 6.4, -2.55], 0.9); text('DUK', 1708, 16, [0.7, 7.3, -2.4], '#ffe27a', 0.7); leaves(2, -2, 8.4, 0.4, 3); break;
    case 'basinTalk': if (f >= 1790) { spark(1800, 18, [0.1, 6.7, -2.5], 0.5, '#bfe6ff'); } break;
    case 'slip': mark('!', 1876, 12, [1.4, 8.6, -2.5], 0.9); { const t = pulse(1878, 14); if (t !== null) P('sp2' + t, (p) => T.fxSpeed(p, t), [1.1, 7.0, -2.6], 1.3, [300, 500], { order: 2 }); } text('BYUR', 1884, 20, [0.5, 7.6, -2.3], '#7fd3ff', 0.85); if (f >= 1900) P('st', (p) => T.fxStars(p, q(((f - 1900) / 40) % 1, 2)), [1.2, 6.9, -2.45], 0.7, [300, 500]); break;
    case 'tired': sweat([39.2, 7.45, -1.2]); if (f % 90 < 40) P('zzt', (p) => T.fxZ(p, q((f % 90) / 40, 2)), [39.3, 8.2, -1.2], 0.6, [300, 500]); break;
    case 'teko': for (const [t0, x] of [[2086, 42.1], [2108, 42.3]]) for (let i = 0; i < 3; i++) { const k = ((f - t0 - i * 5) / 14); if (k >= 0 && k < 1) P('td' + i + t0, (p) => T.fxDrip(p), [x, 7.2 - k * 0.45, -2.72], 0.1); } break;
    case 'clockTick': for (const t0 of [2127, 2157]) ring(t0, 9, [41.4, 8.3, -3.2], 0.5); break;
    case 'clock259': for (let k = 2181; k < 2262; k += 7) ring(k, 6, [41.4, 8.3, -3.2], 0.4 + 0.15 * ramp(k, 2181, 2262)); break;
    case 'clock300': text('TENG', 2263, 20, [41.4, 8.0, -3.0], '#ff6a5a', 1.0); break;
    case 'stand': mark('!', 2395, 20, BH(38.75, PF, -1.2), 0.9); spark(2410, 18, [38.75, 8.3, -1.2], 0.7, '#ffcf8a'); break;
    case 'breath': { const k = q(((f - 2455) / 30) % 1, 2); if (f > 2470) P('br' + k, (p) => { p.g.translate(150, 300); p.g.scale(1.3, 1.3); T.fxPuff(p, k); }, [DOOR_IN[0] + 0.5, 7.55, DOOR_IN[2]], 0.5, [300, 500]); break; }
    case 'knobHand': spark(2570, 18, [0.42, 7.35, -4.1], 0.5, '#bfe6ff'); break;
    case 'cold': spark(2600, 16, [0.5, 8.0, -5.3], 0.6, '#bfe6ff'); spark(2620, 16, [1.3, 7.7, -5.3], 0.5, '#bfe6ff'); break;
    case 'doorOpen': { const t = pulse(2650, 50); if (t !== null) P('ck' + t, (p) => T.fxCreak(p, t), [0.5, 7.9, -4.0], 0.9, [300, 500], { order: 6 }); text('KREEK', 2650, 40, [-0.5, 8.6, -3.7], '#d9c4a0', 0.8); break; }
    case 'ghostReveal': fog([0, 6.3, -2.0], 1.8); bat(-5, 6, 9.5, -2, 0.1); break;
    case 'ghostTall': fog([0, 6.3, -2.0], 1.8); break;
    case 'gulp': mark('!', 2878, 16, BH(DB[0], PF, DB[2]), 0.9); break;
    case 'raise': fog([0, 6.3, -2.0], 1.8); spark(3000, 22, [0.1, 7.7, -2.5], 0.6, '#dfe9ff'); break;
    case 'sandalIn': spark(3040, 20, [0.25, 7.5, -3.0], 0.8, '#8dffb0'); spark(3070, 20, [-0.25, 7.3, -3.0], 0.6, '#8dffb0'); fog([0, 6.3, -2.0], 1.8); break;
    case 'green': spark(3112, 16, [0.2, 7.5, -3.0], 0.9, '#8dffb0'); break;
    case 'itu': mark('!', 3150, 18, BH(DB[0], PF, DB[2]), 1.2); { const t = pulse(3146, 18); if (t !== null) P('sp3' + t, (p) => T.fxSpeed(p, t), [0.1, 7.6, -5.3], 1.0, [300, 500], { order: 2 }); } break;
    case 'maaf': sweat([0.45, 7.85, -2.2], 0.6); break;
    case 'makamFlash': spark(3262, 20, [-45.6, 6.5, 4.9], 0.8, '#ffe9b0'); break;
    case 'bengong': text('...', 3302, 28, [0.65, 8.5, -5.0], '#ffffff', 0.8); break;
    case 'tanya': mark('?', 3380, 28, BH(DB[0], PF, DB[2]), 0.9); break;
    case 'garuk': mark('?', 3430, 28, [0.5, 8.7, -2.2], 0.9); sweat([0.5, 7.9, -2.2], 0.6); break;
    case 'punch': fog([0, 6.3, -2.0], 1.6); if (f >= 3527) { spark(3532, 16, [0.4, 8.3, -2.2], 0.9, '#fff6b0'); text('TING', 3548, 12, [0.7, 8.5, -2.3], '#ffd54a', 0.8); } break;
  }
  return out;
};
