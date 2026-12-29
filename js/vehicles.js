// Fahrzeugdaten. Maße in m, Massen in kg, Momente in Nm. x zeigt nach vorn, Bezug: Vorderachse (x = 0), Fahrbahn (y = 0).
// Grundlage sind veröffentlichte Daten realer Fahrzeuge der jeweiligen Klasse; Werte ohne Quelle sind geschätzt oder
// so berechnet, dass Beschleunigung, Höchstgeschwindigkeit und Bremsweg passen (siehe README).

export const SURF = [
  // name, Reibwert trocken / nass, Rollwiderstand, Schlupf am Maximum, Gleitanteil, Welligkeit (m), Wellenlänge (m), Geräusch, Staub
  { id: 'asphalt', mu: 1.0, wet: 0.72, rr: 1, slip: 1, slide: 0.80, amp: 0.0015, wl: 1.4, snd: 'road', dust: 0 },
  { id: 'cobble', mu: 0.88, wet: 0.50, rr: 1.5, slip: 1.1, slide: 0.82, amp: 0.006, wl: 0.33, snd: 'cobble', dust: 0 },
  { id: 'gravel', mu: 0.62, wet: 0.55, rr: 2.6, slip: 2.4, slide: 0.95, amp: 0.013, wl: 1.7, snd: 'gravel', dust: 1 },
  { id: 'dirt', mu: 0.64, wet: 0.42, rr: 3.2, slip: 2.2, slide: 0.93, amp: 0.022, wl: 2.6, snd: 'gravel', dust: 1 },
  { id: 'grass', mu: 0.52, wet: 0.34, rr: 5.0, slip: 2.0, slide: 0.90, amp: 0.030, wl: 3.1, snd: 'grass', dust: 0.25 },
  { id: 'pave', mu: 0.92, wet: 0.62, rr: 1.3, slip: 1, slide: 0.82, amp: 0.003, wl: 0.6, snd: 'road', dust: 0 },
  { id: 'rock', mu: 0.80, wet: 0.60, rr: 3.0, slip: 1.6, slide: 0.9, amp: 0.05, wl: 2.2, snd: 'gravel', dust: 0.6 },
  { id: 'water', mu: 0.38, wet: 0.38, rr: 26, slip: 2.0, slide: 0.95, amp: 0.02, wl: 3, snd: 'water', dust: 0 },
];
export const S = { asphalt: 0, cobble: 1, gravel: 2, dirt: 3, grass: 4, pave: 5, rock: 6, water: 7 };

export const VEHICLES = [
  {
    id: 'klein', name: 'Kleinwagen', sub: '1,0 Turbo · 95 PS · Frontantrieb',
    ref: { a100: '10,8 s', vmax: '187 km/h' },
    colors: [0x9d1c1f, 0xdfe3e6, 0x1f4e8c, 0x3b4146, 0xd7a21d],
    dim: { l: 4.05, w: 1.75, h: 1.46, front: 0.80, clear: 0.14 },
    units: [{
      m: 1235, cg: [-1.02, 0.54], k: [0.62, 1.27, 1.22],
      box: [0.80, -3.25, 0.875, 0.22, 1.44], cd: 0.65, cl: 0.02, aeroY: 0.55,
      axles: [
        { x: 0, track: 1.525, r: 0.303, w: 0.185, I: 0.85, f: 1.28, zc: 0.24, zr: 0.42, arb: 12500, travel: 0.17, rc: 0, steer: 1, drive: 1, brake: 0.70 },
        { x: -2.548, track: 1.505, r: 0.303, w: 0.185, I: 0.80, f: 1.42, zc: 0.24, zr: 0.42, arb: 7000, travel: 0.18, rc: 0, steer: 0, drive: 0, brake: 0.30 }],
    }],
    tyre: { mu: 1.12, kp: 0.115, ap: 0.145, ls: 0.13, rr: 0.0115, relax: 0.32, snow: 1.05, off: 0.95 },
    steer: { max: 0.62, rate: 0.95 },
    brake: { max: 13.5, hand: 3.6 },
    engine: { idle: 850, max: 6300, inertia: 0.13, turbo: 0.35, drag: [14, 0.0042],
      tq: [[600, 60], [1000, 100], [1600, 168], [2000, 175], [3500, 175], [4300, 155], [5000, 133], [5500, 121.5], [6000, 102], [6400, 70]] },
    gear: { type: 'clutch', ratios: [3.62, 1.96, 1.28, 0.93, 0.74], rev: 3.5, final: 3.93, eff: 0.93, time: 0.25, cap: 260, launch: 2600, up: [2250, 5650], dn: [1250, 3300] },
    diff: { split: 1, front: 0, rear: 0, centre: 0 },
    sound: { cyl: 3, type: 'petrol', cross: 0, pipe: 1.9, bright: 0.55, vol: 0.75, turbo: 0.35 },
    horn: [415, 520], cam: [5.9, 2.05], hood: [-0.22, 1.24], topspeed: 0,
  },
  {
    id: 'sport', name: 'Sportwagen', sub: '5,2 V10 · 560 PS · Allrad',
    ref: { a100: '3,7 s', vmax: '325 km/h' },
    colors: [0xd98b00, 0x3f7d20, 0xe9ebe8, 0x16181b, 0x1b4fa0],
    dim: { l: 4.345, w: 1.90, h: 1.165, front: 0.93, clear: 0.12 },
    units: [{
      m: 1595, cg: [-1.46, 0.455], k: [0.60, 1.18, 1.16],
      box: [0.93, -3.415, 0.95, 0.16, 1.15], cd: 0.74, cl: 0.32, aeroY: 0.42,
      axles: [
        { x: 0, track: 1.63, r: 0.322, w: 0.235, I: 1.15, f: 1.95, zc: 0.34, zr: 0.62, arb: 26000, travel: 0.13, rc: 0, steer: 1, drive: 1, brake: 0.60 },
        { x: -2.56, track: 1.595, r: 0.328, w: 0.295, I: 1.45, f: 2.10, zc: 0.34, zr: 0.62, arb: 21000, travel: 0.13, rc: 0, steer: 0, drive: 1, brake: 0.40, mu: 1.07 }],
    }],
    tyre: { mu: 1.26, kp: 0.105, ap: 0.128, ls: 0.10, rr: 0.0125, relax: 0.26, snow: 0.62, off: 0.72 },
    steer: { max: 0.58, rate: 1.15 },
    brake: { max: 17, hand: 4.2 },
    engine: { idle: 950, max: 8400, inertia: 0.17, turbo: 0, drag: [26, 0.0062],
      tq: [[800, 230], [2000, 375], [3000, 425], [4000, 462], [5000, 503], [6000, 533], [6500, 540], [7500, 516], [8000, 492], [8500, 455]] },
    gear: { type: 'clutch', ratios: [3.13, 2.05, 1.46, 1.14, 0.94, 0.78], rev: 2.81, final: 3.93, eff: 0.885, time: 0.10, cap: 900, launch: 4300, up: [3100, 8150], dn: [1500, 5000] },
    diff: { split: 0.30, front: 40, rear: 260, centre: 220, k: 0.35 },
    sound: { cyl: 10, type: 'petrol', cross: 0, pipe: 1.15, bright: 1, vol: 1, turbo: 0 },
    horn: [440, 554], cam: [5.9, 1.75], hood: [-0.05, 1.02], topspeed: 0,
  },
  {
    id: 'gelaende', name: 'Geländewagen', sub: '4,0 V8 Biturbo · 422 PS · Allrad, 3 Sperren',
    ref: { a100: '5,9 s', vmax: '210 km/h' },
    colors: [0x25292b, 0x5a6248, 0xc9c4b6, 0x7e1518, 0x35506b],
    dim: { l: 4.82, w: 1.93, h: 1.97, front: 0.88, clear: 0.24 },
    units: [{
      m: 2520, cg: [-1.36, 0.80], k: [0.82, 1.45, 1.42],
      box: [0.88, -3.94, 0.95, 0.36, 1.95], cd: 1.60, cl: 0.05, aeroY: 0.95,
      axles: [
        { x: 0, track: 1.638, r: 0.382, w: 0.275, I: 2.2, f: 1.22, zc: 0.27, zr: 0.50, arb: 24000, travel: 0.24, rc: 0, steer: 1, drive: 1, brake: 0.62 },
        { x: -2.89, track: 1.638, r: 0.382, w: 0.275, I: 2.2, f: 1.32, zc: 0.27, zr: 0.50, arb: 11000, travel: 0.27, rc: 0, steer: 0, drive: 1, brake: 0.38 }],
    }],
    tyre: { mu: 1.08, kp: 0.125, ap: 0.165, ls: 0.12, rr: 0.0135, relax: 0.42, snow: 1.2, off: 1.22 },
    steer: { max: 0.60, rate: 0.75 },
    brake: { max: 13, hand: 3.6 },
    engine: { idle: 650, max: 6200, inertia: 0.32, turbo: 0.28, drag: [28, 0.0075],
      tq: [[600, 260], [1200, 430], [2000, 610], [4750, 610], [5250, 564], [5800, 490], [6300, 380]] },
    gear: { type: 'converter', ratios: [5.35, 3.24, 2.25, 1.64, 1.21, 1.00, 0.86, 0.72, 0.60], rev: 4.80, final: 3.45, low: 2.93, eff: 0.80, time: 0.14, cap: 1000, stall: 2200, tr: 1.65, launch: 1900, up: [1700, 5650], dn: [1050, 2900] },
    diff: { split: 0.40, front: 0, rear: 0, centre: 60, k: 0, lockable: 1 },
    sound: { cyl: 8, type: 'petrol', cross: 1, pipe: 1.7, bright: 0.6, vol: 1, turbo: 0.25 },
    horn: [370, 466], cam: [6.9, 2.6], hood: [-0.28, 1.60], topspeed: 210,
  },
  {
    id: 'bus', name: 'Gelenkbus', sub: '18,1 m · 360 PS · 1.700 Nm',
    ref: { a100: '–', vmax: '85 km/h' },
    colors: [0xf2f2ee, 0xe2b007, 0xb3202a, 0x2f6f9f],
    dim: { l: 18.125, w: 2.55, h: 3.10, front: 2.805, clear: 0.30 },
    units: [{
      m: 10500, cg: [-3.19, 1.12], k: [1.12, 2.95, 2.95],
      box: [2.805, -7.15, 1.275, 0.30, 3.08], cd: 4.4, cl: 0, aeroY: 1.6,
      axles: [
        { x: 0, track: 2.10, r: 0.465, w: 0.275, I: 11, f: 1.15, zc: 0.24, zr: 0.42, arb: 160000, travel: 0.17, rc: 0, steer: 1, drive: 0, brake: 0.30 },
        { x: -5.90, track: 1.85, r: 0.465, w: 0.56, I: 20, f: 1.20, zc: 0.24, zr: 0.42, arb: 160000, travel: 0.17, rc: 0, steer: 0, drive: 0, brake: 0.32 }],
      joint: [-7.60, 0.75],
    }, {
      m: 8500, cg: [-3.95, 1.05], k: [1.10, 2.35, 2.35], // Bezug: Gelenkpunkt
      box: [-0.55, -7.72, 1.275, 0.30, 3.08], cd: 0.5, cl: 0, aeroY: 1.6, joint: [0, 0.75],
      axles: [
        { x: -4.29, track: 1.85, r: 0.465, w: 0.56, I: 22, f: 1.20, zc: 0.24, zr: 0.42, arb: 160000, travel: 0.17, rc: 0, steer: 0, drive: 1, brake: 0.38 }],
    }],
    link: { type: 'bus', yaw: 0.92, damp: 26000 },
    tyre: { mu: 0.78, kp: 0.13, ap: 0.26, ls: 0.09, rr: 0.0068, relax: 0.55, snow: 0.95, off: 0.75 },
    steer: { max: 0.90, rate: 0.52 },
    brake: { max: 8.2, hand: 2.6 },
    engine: { idle: 600, max: 2150, inertia: 2.6, turbo: 0.55, drag: [95, 0.085],
      tq: [[500, 700], [800, 1350], [1100, 1700], [1420, 1700], [1600, 1580], [1800, 1406], [2000, 1050], [2200, 500]] },
    gear: { type: 'converter', ratios: [3.36, 1.91, 1.42, 1.00, 0.72, 0.61], rev: 4.23, final: 5.74, eff: 0.88, time: 0.30, cap: 3200, stall: 1350, tr: 2.1, launch: 1100, up: [1150, 1780], dn: [780, 1120], retarder: 1.1 },
    diff: { split: 0, front: 0, rear: 0, centre: 0 },
    sound: { cyl: 6, type: 'diesel', cross: 0, pipe: 2.6, bright: 0.35, vol: 0.95, turbo: 0.8, air: 1 },
    horn: [311, 392], cam: [15, 5.4], hood: [2.95, 1.95], topspeed: 85,
  },
  {
    id: 'lkw', name: 'Sattelzug 40 t', sub: '12,8 l Diesel · 449 PS · 2.200 Nm · 12 Gänge',
    ref: { a100: '–', vmax: '89 km/h' },
    colors: [0x1d4f86, 0xb01e23, 0xe8e8e6, 0x2e6b46],
    dim: { l: 16.5, w: 2.55, h: 4.0, front: 1.44, clear: 0.28 },
    units: [{
      m: 7900, cg: [-1.22, 1.00], k: [0.95, 1.75, 1.75],
      box: [1.44, -4.55, 1.25, 0.35, 3.75], cd: 5.6, cl: 0, aeroY: 2.0,
      axles: [
        { x: 0, track: 2.05, r: 0.492, w: 0.315, I: 13, f: 1.35, zc: 0.28, zr: 0.45, arb: 110000, travel: 0.20, rc: 0, steer: 1, drive: 0, brake: 0.18 },
        { x: -3.70, track: 1.84, r: 0.492, w: 0.62, I: 25, f: 1.35, zc: 0.26, zr: 0.45, arb: 210000, travel: 0.20, rc: 0, steer: 0, drive: 1, brake: 0.27 }],
      joint: [-3.125, 1.15], cabEnd: -0.95,
    }, {
      m: 32100, cg: [-5.28, 1.95], k: [1.20, 3.75, 3.85], // Bezug: Königszapfen
      box: [1.60, -12.0, 1.275, 1.10, 4.0], cd: 1.0, cl: 0, aeroY: 2.4, joint: [0, 1.15],
      axles: [
        { x: -6.39, track: 2.04, r: 0.492, w: 0.385, I: 14, f: 1.55, zc: 0.26, zr: 0.45, arb: 190000, travel: 0.20, rc: 0, steer: 0, drive: 0, brake: 0.183 },
        { x: -7.70, track: 2.04, r: 0.492, w: 0.385, I: 14, f: 1.55, zc: 0.26, zr: 0.45, arb: 190000, travel: 0.20, rc: 0, steer: 0, drive: 0, brake: 0.183 },
        { x: -9.01, track: 2.04, r: 0.492, w: 0.385, I: 14, f: 1.55, zc: 0.26, zr: 0.45, arb: 190000, travel: 0.20, rc: 0, steer: 0, drive: 0, brake: 0.183 }],
    }],
    link: { type: 'truck', yaw: 1.45, damp: 1200 },
    tyre: { mu: 0.80, kp: 0.13, ap: 0.29, ls: 0.08, rr: 0.0055, relax: 0.6, snow: 0.95, off: 0.8 },
    steer: { max: 0.67, rate: 0.46 },
    brake: { max: 8.0, hand: 2.4 },
    engine: { idle: 560, max: 2200, inertia: 3.6, turbo: 0.7, drag: [130, 0.105],
      tq: [[450, 800], [800, 1800], [1000, 2200], [1300, 2200], [1450, 2173], [1600, 1970], [1800, 1720], [2000, 1200], [2250, 400]] },
    gear: { type: 'clutch', ratios: [14.93, 11.64, 9.02, 7.04, 5.64, 4.40, 3.39, 2.65, 2.05, 1.60, 1.28, 1.00], rev: 13.8, final: 2.412, eff: 0.90, time: 0.42, cap: 3400, launch: 950, up: [1150, 1720], dn: [850, 1120], first: 3, skip: 930, retarder: 1.3 },
    diff: { split: 0, front: 0, rear: 0, centre: 0 },
    sound: { cyl: 6, type: 'diesel', cross: 0, pipe: 3.0, bright: 0.4, vol: 1.1, turbo: 1, air: 1 },
    horn: [233, 294], cam: [15.5, 6.3], hood: [1.62, 2.35], topspeed: 89,
  },
];
