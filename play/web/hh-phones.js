// House Horde in a store app, on a TV: seats phones with cast/phones.js, as the Cast page does, over ths-link.js.
(() => {
  if (!window.thsApp || !thsApp.tv()) return;
  let secret = null; try { secret = localStorage.getItem('hh-tv-secret'); } catch {}
  if (!secret) { secret = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('hh-tv-secret', secret); } catch {} }
  const code = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), links = new Map();
  let host = null, phones = null;
  const phone = n => { let p = links.get(n); if (!p) links.set(n, p = { n, id: '', version: '', send: t => host && host.send(n, t), close: () => host && host.drop(n) }); return p; };
  hhHost({
    code, secret, name: 'House Horde', open() {},
    heard: (n, t) => phones && phones.heard(phone(n), t),
    gone: n => { const p = links.get(n); links.delete(n); if (p && phones) phones.gone(p); },
  }).then(h => {
    host = h; phones = hhCastPhones(() => window, code, () => thsSite() + 'controller.html#' + code);
    window.hhApp = { address: () => '', hit: (lane, amount) => phones.hit(lane, amount), newGame: () => phones.newGame() };
  });
})();
