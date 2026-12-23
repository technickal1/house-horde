// Who runs, what they wear and what colour each yard is. Every look shares this, and none of it needs Three.js.
// No two colours look alike with any kind of colour blindness, and two runners who share a pattern are far apart (tools/colorblind.mjs). Nine are the party kit's player colours.
export const RUNNERS = [
  { name: 'Biscuit', loves: ['veggie', 'veggies'], kind: 'Hare', icon: '🐰', color: '#a23304', fur: 0xe2b27c, belly: 0xfff0d6, p: 0 },
  { name: 'Pogo', loves: ['pool', 'pools'], kind: 'Frog', icon: '🐸', color: '#414bc1', fur: 0x6cc93f, belly: 0xf3f7a6, p: 1 },
  { name: 'Maple', loves: ['camp', 'camping'], kind: 'Fox', icon: '🦊', color: '#a1fffb', fur: 0xf07a2a, belly: 0xfff0e0, p: 2 },
  { name: 'Nugget', loves: ['lawn', 'lawns'], kind: 'Hen', icon: '🐔', color: '#fffe30', fur: 0xfff3e0, belly: 0xffffff, p: 3 },
  { name: 'Pockets', loves: ['party', 'parties'], kind: 'Raccoon', icon: '🦝', color: '#9689ff', fur: 0x8d93a6, belly: 0xdfe3ee, p: 4 },
  { name: 'Thistle', loves: ['spooky', 'spooky'], kind: 'Hedgehog', icon: '🦔', color: '#b09928', fur: 0xd9a878, belly: 0xffe6c8, p: 5 },
  { name: 'Puddles', loves: ['toys', 'toys'], kind: 'Duck', icon: '🦆', color: '#2cb2ac', fur: 0x3f8f6a, belly: 0xe9ded0, p: 5, cost: 300 },
  { name: 'Clover', loves: ['dogs', 'dogs'], kind: 'Goat', icon: '🐐', color: '#696f63', fur: 0xf2ece0, belly: 0xffffff, p: 2, cost: 700 },
  { name: 'Mochi', loves: ['snow', 'snow'], kind: 'Panda', icon: '🐼', color: '#bbdd99', fur: 0xfafafa, belly: 0xffffff, p: 1, cost: 1200 },
  { name: 'Rumble', loves: ['camp', 'camping'], kind: 'Dino', icon: '🦖', color: '#662255', fur: 0x45b5b0, belly: 0xf6efc4, p: 4, cost: 2000 },
  { name: 'Twinkle', loves: ['party', 'parties'], kind: 'Unicorn', icon: '🦄', color: '#ff488f', fur: 0xfffaf5, belly: 0xffffff, p: 3, cost: 3000 },
];
// the pattern's marks: white on dark colours, ink on light ones, so they show on every cape
export const markOn = c => { const n = parseInt(c.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) > 120 ? '#1b1230' : '#ffffff'; };
export const PATTERNS = ['Stripes', 'Dots', 'Checks', 'Zigzag', 'Bars', 'Diamonds'];

// hats, bought with caps
export const HATS = [
  { name: 'No hat', icon: '✖️' },
  { name: 'Party hat', icon: '🥳', cost: 80 },
  { name: 'Sun hat', icon: '👒', cost: 120 },
  { name: 'Spinner cap', icon: '🧢', cost: 200, spin: true },
  { name: 'Flower crown', icon: '🌼', cost: 260 },
  { name: 'Cowboy hat', icon: '🤠', cost: 350 },
  { name: 'Chef hat', icon: '👨‍🍳', cost: 450 },
  { name: 'Wizard hat', icon: '🧙', cost: 600 },
  { name: 'Pirate hat', icon: '🏴‍☠️', cost: 800 },
  { name: 'Gold crown', icon: '👑', cost: 1500 },
  { name: 'Horned helm', icon: '🛡️', cost: 1900 },
  { name: 'Cake hat', icon: '🎂', cost: 2600 },
  { name: 'Rocket hat', icon: '🚀', cost: 3600 },
  { name: 'Rainbow', icon: '🌈', cost: 5000 },
  { name: 'Star halo', icon: '🌟', cost: 8000, turn: true },
  { name: 'Snow day hat', icon: '🎅', cost: 150 },
];

// a and b: the lanes, side: the grass beside them, side2 and big: what grows there, rail: the low fence
export const YARD_LOOK = {
  lawn: { a: 0x7ed957, b: 0x6cc948, side: 0x5fb845, side2: ['bush', 'flowers'], big: ['picnic', 'playset'], rail: 0xffffff },
  pool: { a: 0x8fe3ee, b: 0x74d3e4, side: 0x6cc06a, side2: ['flowers', 'bush'], big: ['waterslide', 'fountain'], rail: 0xbfeaff, tile: 1 },
  veggie: { a: 0xa9713f, b: 0x97612f, side: 0x7bb04a, side2: ['corn', 'bush'], big: ['crates'], rail: 0xe8c690 },
  toys: { a: 0xffdc8a, b: 0xffcf6b, side: 0x86c95a, side2: ['flowers', 'bush'], big: ['playset'], rail: 0xffb3d1 },
  dogs: { a: 0xc9b06a, b: 0xb99f58, side: 0x8fae4a, side2: ['bush', 'bush'], big: ['bigbone'], rail: 0xc98a56 },
  snow: { a: 0xe2f1ff, b: 0xbfdaf8, side: 0xcfe5fc, side2: ['drift', 'snowpine'], big: ['snowpine', 'snowman'], rail: 0xffffff, dash: 'rgba(70,120,190,.45)' },
  camp: { a: 0x8fbf5a, b: 0x7fae4c, side: 0x4f9440, side2: ['bush', 'sidefire'], big: ['pinesS', 'tent', 'sidefire'], rail: 0xb9793f },
  spooky: { a: 0xe0a05a, b: 0xcf8d48, side: 0x8a9440, side2: ['jackS', 'bareTree'], big: ['autumn', 'lamp', 'jackS'], rail: 0x7a5aa8, dash: 'rgba(90,40,90,.5)' },
  moon: { a: 0xb7b0d8, b: 0xa59dca, side: 0x7d76a6, side2: ['crater', 'crystal'], big: ['crystal', 'crater', 'satdish'], rail: 0x9fc4ff, dash: 'rgba(255,240,150,.75)' },
  pirate: { a: 0xf4dba0, b: 0xe9c987, side: 0x7cc06a, side2: ['sandpile', 'flowers'], big: ['palm', 'sandpile', 'palm'], rail: 0xb9793f, dash: 'rgba(120,70,30,.5)' },
  party: { a: 0xb49aff, b: 0x9f82f5, side: 0x5f9a5a, side2: ['flowers', 'bush'], big: ['lampposts', 'lamp', 'picnic'], rail: 0xffd76a },
};

export const faces = new Image(); faces.src = 'icons/faces.webp'; // every runner's face in a row, drawn by tools/fence-faces.mjs
