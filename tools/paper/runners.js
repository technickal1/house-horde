// The runners as paper dolls: a dozen flat pieces each, every one turning on its own pin (fence-hoppers/paper/doll.js puts them together).
// Names, colours and patterns follow RUNNERS in fence-hoppers/cast.js, in the same order.
import { markOn } from '../../fence-hoppers/cast.js';
import { INK, CREAM, g, shade, cut, ell, box, line, flat, inside, star, eyes, add, words } from './pen.js';
const RP = 150;
export const RUNNERS = [
  { key: 'biscuit', color: '#cd072b', fur: '#e8b47a', dark: '#b9804c', belly: '#fff0d6', limb: '#e8b47a', hand: '#fff0d6', boots: ['#ffc72e', '#46b865'], pat: 0 },
  { key: 'pogo', color: '#258bf3', fur: '#74d046', dark: '#3f9328', belly: '#f3f7a6', limb: '#74d046', boots: ['#ffc72e', '#ffc72e'], pat: 1 },
  { key: 'maple', color: '#219366', fur: '#f5792a', dark: '#a8430f', belly: '#fff0e0', limb: '#4a2c26', boots: ['#4a2c26', '#4a2c26'], pat: 2 },
  { key: 'nugget', color: '#fee7a3', fur: '#fff3e0', dark: '#e5c793', belly: '#ffffff', limb: '#ffa02e', hand: '#efd9b4', boots: ['#ffa02e', '#ffa02e'], pat: 3, wing: '#fff3e0', bird: 1 },
  { key: 'pockets', color: '#7f25dd', fur: '#9aa1b8', dark: '#474d66', belly: '#e9ecf5', limb: '#5e647a', hand: '#474d66', boots: ['#ff9a3d', '#ff9a3d'], pat: 4 },
  { key: 'thistle', color: '#e7a9bc', fur: '#e0b083', dark: '#6b4630', belly: '#ffe6c8', limb: '#e0b083', boots: ['#6cc93f', '#6cc93f'], pat: 5 },
  { key: 'puddles', color: '#c5f921', fur: '#3f9a70', dark: '#1e5a3e', belly: '#f6efe4', limb: '#ff9a2e', hand: '#f6efe4', boots: ['#ff9a2e', '#ff9a2e'], pat: 2, coat: '#d9c8b0', wing: '#3d6fd8', bird: 1 },
  { key: 'clover', color: '#ea8f29', fur: '#f6f0e4', dark: '#b9a888', belly: '#ffffff', limb: '#f6f0e4', hand: '#7a5a48', boots: ['#7a5a48', '#7a5a48'], pat: 0 },
  { key: 'mochi', color: '#bbdcfc', fur: '#ffffff', dark: '#2c2844', belly: '#ffffff', limb: '#2c2844', boots: ['#ff7fb0', '#ff7fb0'], pat: 1 },
  { key: 'rumble', color: '#922940', fur: '#45b5b0', dark: '#23807d', belly: '#f6efc4', limb: '#45b5b0', hand: '#23807d', boots: ['#ffc72e', '#ffc72e'], pat: 4 },
  { key: 'twinkle', color: '#cd58a2', fur: '#fffaf5', dark: '#cbbcd8', belly: '#ffffff', limb: '#fffaf5', hand: '#ffc83d', boots: ['#ffc83d', '#ffc83d'], pat: 3 },
];
const inPattern = [(u, v) => (u + v) % 3 === 0, (u, v) => u % 2 === 1 && v % 2 === 1, (u, v) => (u + v) % 2 === 0, (u, v) => (v + (u % 4 < 2 ? u % 4 : 4 - u % 4)) % 3 === 0, u => u % 2 === 0, (u, v) => Math.abs(u - 3) + Math.abs(v - 3) === 2 || (u === 3 && v === 3)];
const HEAD = 'M-46 -6 C-62 -22 -60 -66 -42 -80 C-24 -94 24 -94 42 -80 C60 -66 62 -22 46 -6 C28 6 -28 6 -46 -6Z';
const mouth = (w = 13, y = -22, d = 20) => { cut(`M${-w} ${y} Q0 ${y + 6} ${w} ${y} Q${w - 3} ${y + d} 0 ${y + d} Q${3 - w} ${y + d} ${-w} ${y}Z`, '#7a1f3a', 3.5, 0); }, cheeks = (x, y, c = '#ff9a86') => { for (const s of [-1, 1]) flat(ell(s * x, y, 9, 6), c); };
// the hedgehog's coat, and the unicorn's mane
const QUILLS = star(0, -44, 74, 0.8, 17), MANE = ['#ff8fc0', '#ffa24a', '#ffd84a', '#7ed957', '#58b4ff', '#b48cff'];
const comb = () => { cut('M-10 -78 C-32 -96 -24 -112 -12 -106 C-10 -124 10 -126 12 -106 C24 -114 34 -96 12 -78Z', '#e8404a', 4, 0); };
const horns = () => { for (const s of [-1, 1]) { const H = `M${s * 12} -78 C${s * 10} -100 ${s * 18} -118 ${s * 36} -122 C${s * 30} -108 ${s * 30} -96 ${s * 32} -76Z`; cut(H, '#d2a35e', 4, 0); line(`M${s * 13} -92 L${s * 30} -88 M${s * 16} -104 L${s * 31} -101`, '#8a6230', 3.5); } };
const heads = {
  biscuit: {
    back() { cut(HEAD, R.fur); inside(HEAD, () => { flat('M-60 6 C-40 -22 40 -22 60 6 L60 20 -60 20Z', R.dark + '88'); }); cut('M-13 -84 C-20 -62 -10 -50 -2 -40 C2 -52 18 -60 13 -84Z', R.dark, 4); line('M-4 -78 C-6 -66 -4 -58 -1 -52', INK, 3); },
    face() { cut(HEAD, R.fur); cut(ell(0, -22, 27, 19), '#fff0d6', 3.5, 0); eyes(23, -48, 14); cut('M-7 -34 h14 l-7 8Z', '#ff8fa8', 3.5, 0); cut('M-13 -22 Q0 -16 13 -22 Q10 -2 0 -2 Q-10 -2 -13 -22Z', '#7a1f3a', 3.5, 0); flat(box(-6, -20, 12, 7, 1), '#fff'); for (const s of [-1, 1]) flat(ell(s * 40, -28, 9, 6), '#ff9a86'); line('M-34 -70 l14 -3 M34 -70 l-14 -3', R.dark, 5); },
    ear: ['M-14 0 C-24 -40 -20 -88 0 -104 C20 -88 24 -40 14 0Z', '#e8b47a', () => { inside('M-14 0 C-24 -40 -20 -88 0 -104 C20 -88 24 -40 14 0Z', () => { flat(box(-30, -112, 60, 34, 0), '#6b452c'); line('M-26 -78 l8 6 8 -6 8 6 8 -6 8 6 8 -6', INK, 3.5); }); }, () => cut('M-7 -8 C-12 -36 -10 -64 0 -74 C10 -64 12 -36 7 -8Z', '#ff9db4', 3, 0)], earAt: [22, -78, 0.16], earBox: [48, 106],
    tail() { cut(star(0, 0, 19, 0.78, 9), '#fff', 4); }, tailBox: [44, 24, 24],
  },
  maple: {
    back() { cut('M-36 -56 L-76 -16 -60 -12 -64 8 -38 2Z', R.belly, 4); cut('M36 -56 L76 -16 60 -12 64 8 38 2Z', R.belly, 4); cut(HEAD, R.fur); inside(HEAD, () => flat('M-60 -100 H60 V-70 L40 -58 20 -70 0 -56 -20 -70 -40 -58 -60 -70Z', R.dark + '66')); line('M-22 -26 l-6 12 M22 -26 l6 12 M0 -30 v13', R.dark, 5); },
    face() { cut('M-36 -56 L-76 -16 -60 -12 -64 8 -38 2Z', R.belly, 4); cut('M36 -56 L76 -16 60 -12 64 8 38 2Z', R.belly, 4); cut(HEAD, R.fur); inside(HEAD, () => { flat('M-62 -34 C-30 -40 -14 -30 0 -20 C14 -30 30 -40 62 -34 V20 H-62Z', R.belly); }); line(HEAD, INK, 4.5); eyes(23, -48, 13.5); cut(ell(0, -25, 9, 7), INK, 0, 0); cut('M-14 -14 Q0 -8 14 -14 Q9 3 0 3 Q-9 3 -14 -14Z', '#7a1f3a', 3.5, 0); flat(ell(0, -1, 6, 4), '#ff7d95'); line('M-36 -72 l16 4 M36 -72 l-16 4', R.dark, 5); },
    ear: ['M-24 6 L-6 -50 Q0 -58 6 -50 L24 6Z', '#f5792a', () => cut('M-14 -26 L-6 -50 Q0 -58 6 -50 L14 -26 7 -31 0 -25 -7 -31Z', '#4a2c26', 3.5, 0), () => cut('M-12 0 L0 -32 12 0Z', R.belly, 3, 0)], earAt: [32, -74, 0.2], earBox: [54, 60],
    tail() { cut('M-9 0 C-40 -16 -46 -66 -14 -96 C-6 -104 6 -108 16 -104 C46 -84 44 -20 9 0Z', R.fur); cut('M-34 -66 L-22 -58 -10 -70 2 -58 14 -70 26 -58 38 -64 C36 -84 26 -98 16 -104 C6 -108 -6 -104 -14 -96 C-24 -88 -30 -78 -34 -66Z', '#fff', 4, 0); }, tailBox: [92, 110, 6],
  },
  pockets: {
    back() { cut('M-30 -46 L-73 -34 -60 -24 -72 -8 -52 -6 -40 2Z M30 -46 L73 -34 60 -24 72 -8 52 -6 40 2Z', R.belly, 4); cut(HEAD, R.fur); cut('M-13 -88 L-15 -26 0 -12 15 -26 13 -88Z', R.dark, 4, 0); line('M-34 -36 l-4 12 M34 -36 l4 12', R.dark, 5); },
    face() { cut('M-30 -46 L-73 -34 -60 -24 -72 -8 -52 -6 -40 2Z M30 -46 L73 -34 60 -24 72 -8 52 -6 40 2Z', R.belly, 4); cut(HEAD, R.fur); inside(HEAD, () => { flat('M-62 -52 C-40 -72 -14 -66 -6 -46 H6 C14 -66 40 -72 62 -52 V-24 C40 -16 18 -22 8 -32 H-8 C-18 -22 -40 -16 -62 -24Z', R.dark); }); line(HEAD, INK, 4.5); cut(ell(0, -20, 23, 16), R.belly, 3.5, 0); eyes(24, -46, 13); cut(ell(0, -30, 8, 6), INK, 0, 0); cut('M-12 -19 Q0 -13 12 -19 Q8 -3 0 -3 Q-8 -3 -12 -19Z', '#7a1f3a', 3.5, 0); line('M-40 -72 Q-28 -80 -16 -72 M40 -72 Q28 -80 16 -72', R.belly, 6); },
    ear: ['M-22 6 C-26 -28 -12 -40 0 -40 C12 -40 26 -28 22 6Z', '#e9ecf5', () => cut('M-14 6 C-16 -20 -8 -28 0 -28 C8 -28 16 -20 14 6Z', '#9aa1b8', 3, 0), () => cut('M-14 6 C-16 -20 -8 -28 0 -28 C8 -28 16 -20 14 6Z', '#474d66', 3, 0)], earAt: [36, -74, 0.35], earBox: [54, 44],
    tail() { const T = 'M-9 0 C-36 -20 -34 -78 -4 -104 C2 -108 8 -106 12 -102 C38 -72 34 -18 9 0Z'; cut(T, R.fur); inside(T, () => { for (const y of [-20, -50, -80]) { flat(`M-50 ${y} l25 6 25 -6 25 6 25 -6 v-15 l-25 6 -25 -6 -25 6 -25 -6Z`, R.dark); } flat('M-50 -96 l25 6 25 -6 25 6 25 -6 v-30 h-100Z', R.dark); }); line(T, INK, 4.5); }, tailBox: [84, 110, 6],
  },
  mochi: {
    back() { cut(HEAD, R.fur); inside(HEAD, () => flat('M-60 8 C-36 -14 36 -14 60 8 V20 H-60Z', '#d9dbec')); line('M-12 -86 q2 12 -6 20 M0 -88 v18 M12 -86 q-2 12 6 20', '#c4c7de', 5); },
    face() { cut(HEAD, R.fur); for (const s of [-1, 1]) flat(ell(s * 24, -44, 19, 24, s * 0.35), R.dark); eyes(22, -46, 12); cut(ell(0, -28, 8, 6), INK, 0, 0); cut('M-13 -19 Q0 -13 13 -19 Q9 -1 0 -1 Q-9 -1 -13 -19Z', '#7a1f3a', 3.5, 0); flat(ell(0, -5, 6, 4), '#ff7d95'); for (const s of [-1, 1]) flat(ell(s * 41, -21, 8, 6), '#ffb0c6'); },
    ear: ['M-24 8 C-32 -26 -14 -38 0 -38 C14 -38 32 -26 24 8Z', '#2c2844', () => flat(ell(-7, -18, 6, 8, 0.5), '#5a5478'), () => flat(ell(0, -12, 11, 13), '#5a5478')], earAt: [36, -72, 0.4], earBox: [60, 42],
    tail() { cut(ell(0, 0, 17, 15), '#fff', 4); }, tailBox: [40, 20, 20],
  },
  pogo: {
    back() { cut(HEAD, R.fur); inside(HEAD, () => { for (const [x, y, r] of [[-30, -58, 11], [6, -70, 9], [28, -40, 12], [-10, -30, 10], [-40, -20, 8], [10, -8, 8]]) flat(ell(x, y, r), R.dark + '99'); }); },
    face() { cut(HEAD, R.fur); inside(HEAD, () => flat('M-62 -22 C-30 -10 30 -10 62 -22 V20 H-62Z', R.belly)); line(HEAD, INK, 4.5); cut('M-42 -36 Q0 -22 42 -36 Q36 -4 0 -4 Q-36 -4 -42 -36Z', '#7a1f3a', 4, 0); inside('M-42 -36 Q0 -22 42 -36 Q36 -4 0 -4 Q-36 -4 -42 -36Z', () => flat(ell(0, -4, 22, 11), '#ff7d95')); for (const s of [-1, 1]) flat(ell(s * 6, -50, 3, 2.4), R.dark); cheeks(46, -44, '#ffa8a0'); },
    ear: ['M-23 14 C-30 -14 -18 -30 0 -30 C18 -30 30 -14 23 14Z', '#74d046', () => flat(ell(-7, -12, 6, 7), '#a5ea78'), () => { cut(ell(0, -9, 15, 16), '#fff', 4, 0); flat(ell(2, -7, 8, 9.5), INK); flat(ell(-1, -11, 3.2), '#fff'); }], earBox: [58, 34],
    tail() { cut(ell(0, 0, 9, 8), R.fur, 4); }, tailBox: [30, 14, 14],
  },
  nugget: {
    back() { comb(); cut(HEAD, R.fur); inside(HEAD, () => { for (const [x, y] of [[-30, -52], [0, -60], [30, -52], [-16, -34], [16, -34]]) line(`M${x - 10} ${y} q10 11 20 0`, R.dark, 4.5); }); },
    face() { comb(); cut(HEAD, R.fur); eyes(24, -48, 14); cut(ell(0, -8, 9, 12), '#e8404a', 3.5, 0); cut('M-19 -30 Q0 -44 19 -30 L0 -10Z', '#ffa02e', 4, 0); line('M-17 -28 Q0 -22 17 -28', INK, 3.5); cheeks(41, -26, '#ffb3a0'); line('M-34 -70 l14 -3 M34 -70 l-14 -3', '#c98f4a', 5); },
    tail() { for (const [a, c] of [[-0.62, '#efd9b4'], [0.62, '#efd9b4'], [0, '#ffffff']]) { g.save(); g.rotate(a); cut('M-9 4 C-24 -24 -18 -58 0 -66 C18 -58 24 -24 9 4Z', c, 4); line('M0 -50 V-16', '#d9b98a', 4); g.restore(); } }, tailBox: [112, 72, 8],
  },
  thistle: {
    back() { cut(QUILLS, R.dark); inside(QUILLS, () => { for (let v = 0; v < 6; v++) for (let u = 0; u < 7; u++) { const x = -60 + u * 20 + (v % 2) * 10, y = -100 + v * 19; line(`M${x} ${y} l5 -12 5 12`, (u + v) % 2 ? '#a5744e' : '#d0a272', 4.5); } }); },
    face() { cut(QUILLS, R.dark); cut('M-42 -4 C-56 -20 -54 -52 -44 -64 C-34 -58 -26 -66 -20 -74 C-12 -64 -6 -66 0 -76 C6 -66 12 -64 20 -74 C26 -66 34 -58 44 -64 C54 -52 56 -20 42 -4 C28 6 -28 6 -42 -4Z', R.fur, 4); cut(ell(0, -18, 24, 16), R.belly, 3.5, 0); eyes(22, -45, 13); cut(ell(0, -30, 9, 7), INK, 0, 0); mouth(10, -18, 14); cheeks(39, -24, '#ff9d9d'); },
    ear: ['M-14 8 C-18 -12 -8 -20 0 -20 C8 -20 18 -12 14 8Z', '#e0b083', () => {}, () => flat(ell(0, -5, 6, 8), '#ff9db4')], earBox: [36, 24],
    tail() { cut(star(0, 0, 16, 0.7, 8), '#8a5c3e', 4); }, tailBox: [36, 18, 18],
  },
  puddles: {
    back() { cut('M-6 -84 C-14 -104 6 -116 18 -104 C10 -102 8 -94 10 -84Z', R.fur, 4, 0); cut(HEAD, R.fur); inside(HEAD, () => { flat('M-60 -90 H60 V-62 Q0 -44 -60 -62Z', '#5bb58a'); flat('M-62 -14 Q0 6 62 -14 V20 H-62Z', '#fff'); line('M-62 -14 Q0 6 62 -14', INK, 4); }); line(HEAD, INK, 4.5); },
    face() { cut('M-6 -84 C-14 -104 6 -116 18 -104 C10 -102 8 -94 10 -84Z', R.fur, 4, 0); cut(HEAD, R.fur); inside(HEAD, () => { flat('M-62 -10 Q0 4 62 -10 V20 H-62Z', '#fff'); line('M-62 -10 Q0 4 62 -10', INK, 4); }); line(HEAD, INK, 4.5); eyes(23, -52, 14); cut('M-24 -20 Q0 -4 24 -20 Q18 -4 0 -4 Q-18 -4 -24 -20Z', '#c9372f', 3.5, 0); cut('M-34 -26 Q-22 -42 0 -38 Q22 -42 34 -26 Q18 -14 0 -18 Q-18 -14 -34 -26Z', '#ffc72e', 4, 0); for (const s of [-1, 1]) flat(ell(s * 6, -31, 2.6, 2), '#8a5a00'); },
    tail() { cut('M-14 6 C-26 -14 -16 -34 4 -40 C20 -44 26 -28 14 -26 C22 -14 22 0 14 6Z', '#d9c8b0', 4); line('M4 -40 C-8 -30 -4 -14 6 -12', INK, 4); }, tailBox: [56, 46, 12],
  },
  clover: {
    back() { horns(); cut(HEAD, R.fur); cut('M-22 -86 C-26 -66 -14 -56 -4 -44 C2 -58 20 -62 20 -86Z', '#fff', 4, 0); line('M-34 -34 l-4 12 M34 -34 l4 12 M0 -26 v13', R.dark, 5); },
    face() { horns(); cut('M-12 0 C-14 16 -4 26 2 30 C8 20 14 14 12 0Z', '#fff', 4, 0); cut(HEAD, R.fur); cut(ell(0, -20, 27, 18), '#fff', 3.5, 0); eyes(23, -48, 13); cut('M-8 -33 h16 l-8 8Z', '#ff8fa8', 3.5, 0); mouth(12, -20, 17); cut('M-20 -88 C-22 -72 -10 -66 0 -60 C8 -68 20 -74 18 -88Z', '#fff', 4, 0); cheeks(41, -26, '#ffb8a8'); },
    ear: ['M-12 4 C-22 -20 -16 -50 0 -58 C16 -50 22 -20 12 4Z', '#f6f0e4', () => {}, () => cut('M-6 -4 C-11 -20 -8 -36 0 -42 C8 -36 11 -20 6 -4Z', '#ff9db4', 3, 0)], earBox: [44, 62],
    tail() { cut('M-10 6 C-20 -10 -12 -32 2 -36 C16 -28 20 -8 10 6Z', '#fff', 4); }, tailBox: [44, 40, 10],
  },
  rumble: {
    back() { for (const [y, r] of [[-92, 22]]) cut(`M-16 -78 L0 ${y - r} 16 -78Z`, '#ff9a3d', 4, 0); cut(HEAD, R.fur); inside(HEAD, () => { for (const [x, y] of [[-36, -56], [38, -48], [-30, -22], [32, -18]]) flat(ell(x, y, 9, 7), R.dark + '88'); }); for (const y of [-62, -28]) cut(`M-15 ${y + 14} L0 ${y - 16} 15 ${y + 14} 0 ${y + 20}Z`, '#ff9a3d', 4); },
    face() { cut('M-16 -78 L0 -114 16 -78Z', '#ff9a3d', 4, 0); cut(HEAD, R.fur); eyes(24, -56, 14); cut('M-42 -34 C-40 -46 40 -46 42 -34 C46 -10 30 -2 0 -2 C-30 -2 -46 -10 -42 -34Z', '#7fd3ce', 4, 0); for (const s of [-1, 1]) flat(ell(s * 12, -33, 3.6, 2.8), INK); line('M-36 -21 Q0 -11 36 -21', INK, 4); for (const x of [-26, -9, 9, 26]) cut(`M${x - 6} -18 h12 l-6 11Z`, '#fff', 3, 0); line('M-38 -78 l16 5 M38 -78 l-16 5', R.dark, 6); },
    tail() { cut('M-26 0 C-34 -30 -20 -70 12 -92 C22 -70 34 -30 26 0 C12 8 -12 8 -26 0Z', R.fur, 4.5); for (const [x, y] of [[4, -66], [0, -40], [0, -14]]) cut(`M${x - 11} ${y + 9} L${x} ${y - 14} ${x + 11} ${y + 9}Z`, '#ff9a3d', 3.5); }, tailBox: [76, 96, 8],
  },
  twinkle: {
    back() { cut('M-9 -80 L2 -124 12 -80Z', '#ffc83d', 4, 0); line('M-5 -94 L9 -90 M-1 -106 L7 -103', '#c98a00', 3.5); cut(HEAD, R.fur); MANE.forEach((c, i) => { const y = -88 + i * 15; cut(ell(i % 2 ? 9 : -9, y + 8, 21, 13, i % 2 ? 0.4 : -0.4), c, 3.5, 3); }); },
    face() { cut('M-9 -80 L2 -124 12 -80Z', '#ffc83d', 4, 0); line('M-5 -94 L9 -90 M-1 -106 L7 -103', '#c98a00', 3.5); cut(HEAD, R.fur); cut(ell(0, -18, 29, 19), '#ffd3e4', 3.5, 0); eyes(24, -48, 14); for (const s of [-1, 1]) { flat(ell(s * 9, -24, 3.4, 2.8), '#b04a7a'); line(`M${s * 36} -60 l${s * 8} -6 M${s * 38} -52 l${s * 9} -2`, INK, 3.5); } mouth(11, -16, 13); cut(ell(-18, -82, 17, 11, -0.5), MANE[0], 3.5, 0); cut(ell(2, -86, 15, 11, 0.2), MANE[1], 3.5, 0); cut(ell(20, -80, 14, 10, 0.6), MANE[5], 3.5, 0); cheeks(42, -28, '#ffb0d8'); },
    ear: ['M-14 6 C-20 -20 -8 -36 0 -42 C8 -36 20 -20 14 6Z', '#fffaf5', () => {}, () => cut('M-7 2 C-10 -14 -4 -24 0 -28 C4 -24 10 -14 7 2Z', '#ffb0d8', 3, 0)], earBox: [40, 46],
    tail() { MANE.forEach((c, i) => { const s = 1 - i * 0.13; cut(`M-6 4 C${-52 * s} ${-26 * s} ${-44 * s} ${-84 * s} ${-6 * s} ${-104 * s} C${44 * s} ${-84 * s} ${40 * s} ${-20 * s} 8 4Z`, c, 3, 0); }); }, tailBox: [92, 108, 8],
  },
};
let R = null;
const CAPE = 'M-24 0 C-34 22 -48 48 -56 74 C-46 84 -38 70 -28 79 C-19 87 -10 73 0 81 C10 73 19 87 28 79 C38 70 46 84 56 74 C48 48 34 22 24 0 C12 6 -12 6 -24 0Z';
for (const r of RUNNERS) {
  const H = heads[r.key], k = r.key + '.', as = f => () => { R = r; f(); };
  add(k + 'back', 160, 126, 32, as(H.back), RP, 4); add(k + 'face', 160, 126, 32, as(H.face), RP, 4);
  if (H.ear) { const [d, c, b, f] = H.ear; add(k + 'ear', H.earBox[0], H.earBox[1], 10, as(() => { cut(d, c); b(); }), RP, 4); add(k + 'earF', H.earBox[0], H.earBox[1], 10, as(() => { cut(d, c); if (r.key === 'biscuit' || r.key === 'maple') b(); f(); }), RP, 4); }
  add(k + 'tail', ...H.tailBox, as(H.tail), RP, 4);
  const BODY = 'M-25 -50 C-38 -30 -42 -8 -34 0 C-20 8 20 8 34 0 C42 -8 38 -30 25 -50 C12 -56 -12 -56 -25 -50Z';
  add(k + 'body', 84, 56, 8, as(() => { cut(BODY, r.coat || r.fur); if (r.key === 'mochi') cut('M-25 -50 C-31 -40 -36 -30 -37 -24 C-20 -18 20 -18 37 -24 C36 -30 31 -40 25 -50 C12 -56 -12 -56 -25 -50Z', r.dark, 4, 0); }), RP, 4);
  add(k + 'tum', 84, 56, 8, as(() => { cut(BODY, r.coat || r.fur); if (r.key === 'mochi') cut('M-25 -50 C-31 -40 -36 -30 -37 -24 C-20 -18 20 -18 37 -24 C36 -30 31 -40 25 -50 C12 -56 -12 -56 -25 -50Z', r.dark, 4, 0); else cut(ell(0, -20, 23, 21), r.belly, 3.5, 0); }), RP, 4);
  add(k + 'arm', 40, 6, 46, as(() => { if (r.wing) { cut('M-10 -3 C-20 14 -20 34 -2 46 C16 40 20 14 10 -3Z', r.wing); line('M-7 22 q7 7 13 -1 M-4 33 q5 5 10 -1', shade(r.wing, -0.25), 4); return; } cut('M-9 -2 C-13 14 -13 28 -11 40 C-6 47 6 47 11 40 C13 28 13 14 9 -2Z', r.limb); cut(ell(0, 37, 11, 9), r.hand || r.limb, 4, 0); }), RP, 4);
  add(k + 'cape', 118, 6, 88, as(() => { // the player's colour and pattern, where everybody can see it
    cut(CAPE, r.color); inside(CAPE, () => { const mark = markOn(r.color); g.fillStyle = mark; const s = 17, pat = inPattern[r.pat]; for (let u = 0; u < 7; u++) for (let v = 0; v < 6; v++) if (pat(u, v)) { if (r.pat === 1) flat(ell((u - 3) * s, v * s - 5, 8.6), mark); else g.fillRect((u - 3.5) * s, v * s - 8, s, s); } });
    line(CAPE, INK, 4.5); cut(box(-25, -5, 50, 12, 6), shade(r.color, -0.18), 4); cut(ell(0, 1, 5.5), '#ffc83d', 3.5, 0); }), RP, 4);
  add(k + 'bow', 62, 18, 18, as(() => { cut('M0 0 L-28 -15 Q-32 0 -28 15Z', r.color, 4); cut('M0 0 L28 -15 Q32 0 28 15Z', r.color, 4); cut(ell(0, 0, 8), shade(r.color, -0.18), 4); }), RP, 4);
  r.boots.forEach((c, i) => {
    add(k + 'leg' + i, 40, 40, 6, as(() => { if (r.bird) { cut(box(-6, -40, 12, 34, 4), c); cut('M-19 4 C-20 -8 -10 -12 0 -12 C10 -12 20 -8 19 4 L8 1 0 5 -8 1Z', c, 3.5); return; } cut(box(-10, -40, 20, 28, 5), r.limb); cut('M-16 -25 H16 L18 -2 Q18 4 12 4 H-12 Q-18 4 -18 -2Z', c, 3.5); flat(box(-16, -4, 32, 7, 2), '#fff'); line('M-17 -5 H17', INK, 3); }), RP, 4);
    add(k + 'sole' + i, 46, 44, 16, as(() => { if (r.bird) { cut(box(-6, -42, 12, 32, 4), c); cut('M-5 -16 L-20 6 -10 6 -2 12 6 12 12 6 20 6 5 -16Z', c, 3.5); line('M-2 -8 L-9 3 M2 -8 L9 3 M0 -8 V7', shade(c, -0.3), 3.5); return; } cut(box(-9, -42, 18, 26, 5), r.limb); cut('M-15 -28 C-23 -14 -20 6 -9 11 C-3 14 3 14 9 11 C20 6 23 -14 15 -28 C7 -33 -7 -33 -15 -28Z', c, 3.5); cut('M-9 -22 C-14 -12 -12 1 -6 5 C-2 7 2 7 6 5 C12 1 14 -12 9 -22 C4 -25 -4 -25 -9 -22Z', '#fff4e0', 2.5, 0); line('M-7 -13 H7 M-8 -5 H8', INK, 2.5); }), RP, 4);
  });
}

// ---------- hats: one card each, standing on the crown of the head ----------
const hat = (n, w, up, down, f) => add('hat.' + n, w, up, down, f, RP, 4), Y = '#ffc83d';
hat(1, 60, 92, 4, () => { cut('M-27 0 L0 -74 27 0 Q0 8 -27 0Z', '#ff8fc0'); inside('M-27 0 L0 -74 27 0 Q0 8 -27 0Z', () => { for (const y of [-6, -30, -54]) flat(`M-40 ${y} L40 ${y - 14} V${y - 25} L-40 ${y - 11}Z`, '#ffd84a'); }); line('M-27 0 L0 -74 27 0 Q0 8 -27 0Z'); cut(star(0, -76, 15, 0.7, 9), '#fff', 4); });
hat(2, 140, 46, 12, () => { cut(ell(0, -2, 66, 12), '#f4d58a'); cut('M-36 -4 C-38 -44 38 -44 36 -4 Q0 6 -36 -4Z', '#f7dd9b'); cut('M-37 -8 Q0 4 37 -8 V-18 Q0 -6 -37 -18Z', '#ff5a5f', 4, 0); cut(star(22, -14, 12, 0.6, 6), '#fff', 3.5, 0); flat(ell(22, -14, 4), Y); });
hat(3, 100, 46, 6, () => { const C = 'M-42 0 C-44 -44 44 -44 42 0 Q0 8 -42 0Z'; cut(C, '#ff5a5f'); inside(C, () => { flat(box(-20, -50, 21, 60, 0), '#ffd84a'); flat(box(1, -50, 20, 60, 0), '#3d8bff'); flat(box(21, -50, 30, 60, 0), '#46b865'); }); line(C); line('M-20 -30 V2 M1 -33 V4 M21 -30 V2', INK, 3); });
hat('spin', 110, 12, 12, () => { cut('M0 -4 C-20 -14 -50 -10 -50 0 C-50 8 -20 6 0 4 C20 -6 50 -8 50 0 C50 10 20 14 0 4Z', '#ffd84a', 4, 0); cut(ell(0, 0, 7), '#ff5a5f', 3.5, 0); });
hat(4, 110, 24, 14, () => { line('M-46 2 Q0 14 46 2', INK, 13); line('M-46 2 Q0 14 46 2', '#46a83c', 6); [['#ff8fc0', -42, -2], ['#ffd84a', -21, 4], ['#fff', 0, 5], ['#b48cff', 21, 4], ['#ff8fc0', 42, -2]].forEach(([c, x, y]) => { cut(star(x, y, 15, 0.62, 6), c, 3.5, 3); flat(ell(x, y, 4.5), '#ff8a2a'); }); });
hat(5, 140, 62, 14, () => { cut('M-66 -10 C-60 14 60 14 66 -10 C50 4 -50 4 -66 -10Z', '#a8683a'); cut('M-34 0 C-38 -30 -30 -56 -14 -56 Q0 -46 14 -56 C30 -56 38 -30 34 0 Q0 8 -34 0Z', '#b97745'); cut('M-35 -4 Q0 6 35 -4 V-15 Q0 -5 -35 -15Z', INK, 3, 0); cut(star(0, -10, 11, 0.5), Y, 3.5, 0); });
hat(6, 100, 80, 4, () => { cut('M-30 -22 C-56 -34 -44 -66 -22 -58 C-18 -80 18 -80 22 -58 C44 -66 56 -34 30 -22Z', '#fff'); cut(box(-31, -30, 62, 32, 5), '#fff'); line('M-15 -24 V-6 M0 -24 V-6 M15 -24 V-6', '#c9c2d6', 4); });
hat(7, 140, 108, 12, () => { cut(ell(0, -2, 64, 11), '#4b35a8'); cut('M-34 -3 C-22 -40 -14 -72 24 -100 C16 -76 26 -40 34 -3 Q0 7 -34 -3Z', '#5a43c4'); cut('M-34 -6 Q0 4 34 -6 V-17 Q0 -7 -34 -17Z', Y, 4, 0); cut(star(-6, -38, 11, 0.5), Y, 3.5, 0); cut(star(12, -62, 8, 0.5), Y, 3, 0); });
hat(8, 140, 62, 8, () => { cut('M-64 -4 C-60 -34 -30 -56 0 -56 C30 -56 60 -34 64 -4 C40 -16 -40 -16 -64 -4Z', '#2a2140'); line('M-60 -8 C-40 -18 40 -18 60 -8', Y, 5); cut(ell(0, -33, 12, 11), '#fff', 3, 0); for (const s of [-1, 1]) flat(ell(s * 4.5, -34, 3, 3.6), INK); line('M-17 -18 L17 -25 M-17 -25 L17 -18', '#fff', 4.5); });
hat(9, 90, 56, 6, () => { cut('M-34 2 L-40 -44 -18 -22 0 -50 18 -22 40 -44 34 2 Q0 10 -34 2Z', Y); for (const [x, y] of [[-40, -46], [0, -50], [40, -46]]) cut(ell(x, y, 6), '#fff', 3.5, 0); for (const [x, c] of [[-20, '#ff5a5f'], [0, '#1fc7a9'], [20, '#ff5a5f']]) cut(ell(x, -6, 6), c, 3.5, 0); });
hat(10, 150, 66, 6, () => { for (const s of [-1, 1]) cut(`M${s * 34} -10 C${s * 60} -8 ${s * 70} -30 ${s * 62} -60 C${s * 54} -42 ${s * 48} -34 ${s * 32} -34Z`, '#fff0d6'); cut('M-40 0 C-42 -50 42 -50 40 0 Q0 8 -40 0Z', '#aab4c8'); cut('M-42 2 Q0 12 42 2 V-10 Q0 0 -42 -10Z', Y, 4, 0); cut(box(-6, -40, 12, 38, 3), Y, 3.5, 0); });
hat(11, 130, 110, 8, () => { cut(ell(0, 0, 58, 8), '#fff'); cut(box(-44, -32, 88, 34, 8), '#ff8fc0'); cut(box(-28, -62, 56, 34, 7), '#b9743f'); cut('M-44 -26 V-32 Q-44 -38 -36 -38 H36 Q44 -38 44 -32 V-26 q-9 14 -17.600 0 q-9 10 -17.600 0 q-9 14 -17.600 0 q-9 10 -17.600 0 q-9 14 -17.600 0Z', '#fff', 4, 0); for (const [x, c] of [[-16, '#58d0ff'], [0, '#ffd84a'], [16, '#7ed957']]) { cut(box(x - 4, -84, 8, 24, 2), c, 3.5); cut(`M${x} -104 q9 13 0 18 q-9 -5 0 -18Z`, '#ff8a2a', 3, 0); } });
hat(12, 100, 122, 6, () => { cut('M-20 -26 L-42 0 -20 -4Z M20 -26 L42 0 20 -4Z', '#ff5a5f'); cut('M-20 0 C-26 -40 -24 -80 0 -114 C24 -80 26 -40 20 0Z', '#fff'); inside('M-20 0 C-26 -40 -24 -80 0 -114 C24 -80 26 -40 20 0Z', () => flat(box(-40, -120, 80, 42, 0), '#ff5a5f')); line('M-20 0 C-26 -40 -24 -80 0 -114 C24 -80 26 -40 20 0Z M-23 -78 H23'); cut(ell(0, -48, 11), '#8fd8ff', 4, 0); cut('M-24 0 Q-14 8 0 2 Q14 8 24 0 L18 -10 H-18Z', '#ffa51f', 4, 0); });
hat(13, 160, 76, 8, () => { ['#ff5a5f', '#ff9a3d', '#ffd84a', '#5fd06a', '#3d9bff', '#9a6bff'].forEach((c, i) => { const r = 66 - i * 6.5; g.lineWidth = 7.5; g.strokeStyle = c; g.beginPath(); g.arc(0, -2, r, Math.PI, 0); g.stroke(); }); g.lineWidth = 4; g.strokeStyle = INK; for (const r of [70, 29.5]) { g.beginPath(); g.arc(0, -2, r, Math.PI, 0); g.stroke(); } for (const s of [-1, 1]) cut(`M${s * 74} 2 C${s * 82} -16 ${s * 62} -24 ${s * 56} -16 C${s * 48} -28 ${s * 30} -22 ${s * 32} -10 C${s * 18} -8 ${s * 22} 4 ${s * 30} 4 H${s * 68}Z`, '#fff', 4, 0); });
hat(14, 130, 50, 4, () => { g.lineWidth = 15; g.strokeStyle = INK; g.stroke(ell(0, -26, 46, 12)); g.lineWidth = 7; g.strokeStyle = Y; g.stroke(ell(0, -26, 46, 12)); for (const [x, y, r] of [[-46, -26, 13], [46, -26, 13], [-20, -14, 14], [20, -14, 14]]) cut(star(x, y, r, 0.5), '#fff0a8', 3.5, 0); });
hat(15, 110, 90, 10, () => { cut('M-34 -4 C-26 -50 0 -76 40 -62 C28 -52 30 -30 34 -4Z', '#ff5a5f'); cut('M-40 4 Q-46 -14 -34 -14 Q0 -4 34 -14 Q46 -14 40 4 Q0 14 -40 4Z', '#fff'); cut(star(42, -58, 14, 0.76, 9), '#fff', 4); });
