// Faces on the TV: each player's own (added in controller.html), and other people's for Nice List (photos.html). A phone sends
// the ones saved on it in small pieces of text over its direct link.
// Nothing is stored here: a picture lives in this page's memory and is gone when the page closes. Every picture is checked and
// drawn again at one size before it is shown, so what a phone sent is never shown as it came.
export const MOST = 16, PIECES = 150, SIZE = 320;
const key = name => name.toLowerCase();

/** The width and height a JPEG says it has, or null: read before it is opened, so a tiny file can't unpack into a huge picture. */
export function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8] };
    i += 2 + (b[i + 2] << 8 | b[i + 3]);
  }
  return null;
}
async function open(text) {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0)), s = jpegSize(bytes); if (!s || !s.w || !s.h || s.w > 1024 || s.h > 1024) return '';
  const pic = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })), c = document.createElement('canvas'); c.width = c.height = SIZE;
  const k = Math.min(pic.width, pic.height); c.getContext('2d').drawImage(pic, (pic.width - k) / 2, (pic.height - k) / 2, k, k, 0, 0, SIZE, SIZE); pic.close();
  return new Promise(done => c.toBlob(b => done(b ? URL.createObjectURL(b) : ''), 'image/jpeg', 0.88));
}

/** changed() runs when there is something new to show; clean(name) is the page's own rule for names. */
export function Faces(clean, changed) {
  const sets = new Map(), own = new Map(); // a phone's id -> what it sent; a player's id -> that player's own face
  const forget = s => { for (const f of s.list) if (f.url) URL.revokeObjectURL(f.url); };
  const all = () => { const by = new Map(); for (const s of sets.values()) for (const f of s.list) if (!by.has(key(f.name)) || f.url && !by.get(key(f.name)).url) by.set(key(f.name), f); return [...by.values()].slice(0, MOST); };
  return {
    all,
    tag: id => sets.get(id)?.tag || '',
    of: name => { for (const s of sets.values()) for (const f of s.list) if (f.url && key(f.name) === key(name)) return f.url; return ''; },
    /** A player's own face, and the tag it came with. */
    mine: id => own.get(id)?.url || '', mineTag: id => own.get(id)?.tag || '',
    /** Forgets the own faces of players who are gone. */
    only(ids) { for (const [id, o] of own) if (!ids.includes(id)) { if (o.url) URL.revokeObjectURL(o.url); own.delete(id); } },
    /** One message from a phone; true when it was about faces. */
    heard(id, t) {
      let m; const s = sets.get(id);
      if ((m = /^G (\d{1,3}) ([a-z0-9]{1,8})$/.exec(t))) { // this player's own face, in so many pieces; 0 takes it away
        const n = +m[1], o = own.get(id) || { url: '', tag: '', now: null }; own.set(id, o); o.now = n && n <= PIECES ? { n, tag: m[2], text: [] } : null;
        if (!n) { if (o.url) URL.revokeObjectURL(o.url); own.delete(id); changed(); } return true;
      }
      if ((m = /^g (\d{1,3}) ([\w+/=]{1,490})$/.exec(t))) {
        const o = own.get(id), w = o && o.now; if (!w || +m[1] !== w.text.length) return true; w.text.push(m[2]);
        if (w.text.length === w.n) open(w.text.join('')).then(u => { if (own.get(id) !== o || o.now !== w) return u && URL.revokeObjectURL(u); o.now = null; if (!u) return; if (o.url) URL.revokeObjectURL(o.url); o.url = u; o.tag = w.tag; changed(); }).catch(() => {}); return true;
      }
      if ((m = /^F set ([a-z0-9]{1,8})$/.exec(t))) { const n = { tag: '', want: m[1], list: [], now: null }; if (s) forget(s); sets.set(id, n); return true; } // (a phone sends its whole set again when it changed)
      if ((m = /^F (\d{1,3}) (.{1,40})$/u.exec(t))) { const name = clean(m[2]), n = +m[1]; if (s) { s.now = null; if (name && n <= PIECES && s.list.length < MOST) { const f = { name, url: '' }; s.list.push(f); if (n) s.now = { f, n, text: [] }; } } return true; }
      if ((m = /^f (\d{1,3}) ([\w+/=]{1,490})$/.exec(t))) {
        const w = s && s.now; if (!w || +m[1] !== w.text.length) return true; w.text.push(m[2]);
        if (w.text.length === w.n) { s.now = null; open(w.text.join('')).then(u => { if (sets.get(id) !== s) return u && URL.revokeObjectURL(u); w.f.url = u; changed(); }).catch(() => {}); } return true;
      }
      if (t === 'F end') { if (s) { s.tag = s.want; changed(); } return true; }
      return false;
    },
  };
}
