// Phones as controllers in the store apps. Takes the place of each game's link.js and offers the same three calls, but
// nothing leaves the house: the app on the TV serves the controller page itself, and the phone keeps one plain
// WebSocket open to it. No message relay, no website, no account.
//
// On the TV: hhHost. On the phone (a page the TV served): hhDial. The phone proves it can see the TV with the four
// digits on its screen, or with the secret the TV gave it last time; PhoneServer.java checks that before it lets it in.
(() => {
  const dir = location.pathname.replace(/[^/]*$/, ''), app = window.thsApp;

  /** What a phone opens: http://10.0.0.5:8787/sprout-swap/, or "" when this device is off the network. */
  window.thsSite = () => { const base = app ? app.base() : ''; return base && base + dir; };

  if (app) window.hhHost = to => {
    window.thsPhones = {
      open(n) { app.send(n, 'S ' + JSON.stringify({ secret: to.secret, name: to.name })); to.open(n); },
      heard: (n, t) => to.heard(n, t),
      gone: n => to.gone(n),
    };
    app.host(dir, to.code, to.secret);
    const link = { send: (n, t) => app.send(n, t), drop: n => app.drop(n), close: () => app.closePhones() };
    // The address can change while the game is open: another app took the port while this one was away, or the device
    // changed networks. Or the game drew its code before there was an address. The code to scan follows it. (House Horde asks for the address again by itself.)
    let shown = '';
    setInterval(() => {
      const site = thsSite(), g = document.getElementById('joinQr'); if (!site || site === shown) return;
      if (g && window.hhQr && (shown || g.firstElementChild.getAttribute('d'))) { const q = hhQr(site + 'controller.html#' + to.code); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); }
      shown = site;
    }, 1000);
    // Wi-Fi can come up after the game does: there is nothing to scan until it has.
    return new Promise(done => { const look = () => app.base() ? done(link) : setTimeout(look, 3000); look(); });
  };

  /** Finding a TV that is already on needs the relay, which the store apps don't have. */
  window.hhFind = () => Promise.resolve(null);

  if (!app) {
    const hide = document.createElement('style');
    hide.textContent = 'a[href^="index.html"],a[href^="start.html"],#leave,#here{display:none!important}';
    document.head.append(hide);
    window.hhDial = (words, id, onsaved) => {
      const s = { readyState: 0, onopen: null, onmessage: null, onclose: null, stage: 'relay', via: 'wifi' };
      const ws = new WebSocket('ws://' + location.host + '/ws?k=' + encodeURIComponent(words));
      const end = () => { if (s.readyState === 3) return; s.readyState = 3; clearTimeout(late); ws.close(); if (s.onclose) s.onclose(); };
      const late = setTimeout(end, 12000);
      ws.onopen = () => { clearTimeout(late); s.stage = 'open'; s.readyState = 1; if (s.onopen) s.onopen(); };
      ws.onmessage = e => { if (e.data.startsWith('S ')) onsaved(JSON.parse(e.data.slice(2))); else if (s.onmessage) s.onmessage({ data: e.data }); };
      ws.onclose = end;
      s.send = t => { if (s.readyState === 1) ws.send(t); };
      s.close = end;
      return s;
    };
  }
})();
