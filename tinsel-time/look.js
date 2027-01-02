// How a player looks: an ornament in the party kit's color with that player's own pattern. The TV and the phones both use it.
// Colors: the kit's nine, its two extra, and coal for a twelfth. Each pattern is a tile of white or navy lines.
(() => {
  const LOOKS = [['#414bc1', 'Blue'], ['#a23304', 'Rust'], ['#fffe30', 'Yellow'], ['#a1fffb', 'Ice'], ['#9689ff', 'Lilac'], ['#b09928', 'Olive'], ['#2cb2ac', 'Teal'], ['#ff488f', 'Pink'], ['#696f63', 'Gray'], ['#bbdd99', 'Mint'], ['#662255', 'Plum'], ['#14140f', 'Coal']].map(([color, name]) => ({ color, name }));
  const LIGHT = [0, 1, 8, 10, 11]; // these get white lines
  // drawn on a 24 by 24 tile
  const LINES = ['M0 6H24M0 18H24', 'M6 0V24M18 0V24', 'M0 12 6 4 12 12 18 4 24 12M0 24 6 16 12 24 18 16 24 24', 'M12 2V22M2 12H22', 'M0 0 24 24M-6 18 6 30M18 -6 30 6', 'M0 12Q6 2 12 12T24 12', 'M12 3 21 12 12 21 3 12Z', 'M12 4A8 8 0 1 0 12.01 4Z', 'M0 0H24V24H0ZM12 0V24M0 12H24', 'M4 20 12 5 20 20Z', 'M0 24 24 0M-6 6 6 -6M18 30 30 18', 'M12 3V21M4 7.500 20 16.500M20 7.500 4 16.500'];
  const tile = i => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${LINES[i]}" fill="none" stroke="${LIGHT.includes(i) ? '#fff' : '#1d2b4a'}" stroke-width="3" stroke-opacity=".8"/></svg>`)}")`;
  /** The markup of an ornament. look: 0 to 11, or -1 for the couch. Its size comes from the font size around it.
   *  face: the address of a picture, which then fills the ornament and leaves the color and pattern as a ring around it. */
  window.ttBall = (look, face = '') => { const L = LOOKS[look]; return `<i class="ball${L ? '' : ' couch'}"><i style="${L ? `background:${L.color} ${tile(look).replace(/"/g, '&quot;')} 0 0/38% 38%` : 'background:#fffdf6'}"></i><img src="art/ball.webp" alt="" draggable="false">${face ? `<img class="me" src="${face}" alt="" draggable="false">` : ''}</i>`; };
  window.ttLooks = LOOKS;
})();
