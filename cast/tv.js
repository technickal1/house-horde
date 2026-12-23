// A copy of the TV app's tv.js (house-horde-tv assets), used by the Cast page. Keep the two alike.
// Added by the TV app after the game's page has run: start in TV mode, and show how to join with a phone.
//
// The app then calls the game's window.onRemoteKey(player, key, down) for every
// press and release. player is 1 to 6, the lane (5 and 6 only in Teamwork); key is ArrowLeft, ArrowRight,
// ArrowUp, ArrowDown or Enter (OK). Held buttons don't repeat.
//
// The game may also offer these, and the phones work better for it:
//   onRemoteAim(player, x)  aim a lane directly, x from -1 (left) to 1 (right)
//   hhLanes()               [{name, color, face, member, bot, auto, charge}], one per lane
//   hhSit(lane, member)     who plays in a lane, both counted from 0
//   hhJoin(player)          someone wants this lane: add it, or take it from Claude
//   hhMenu(player)          open the pause menu for this player
//   hhPhone(player, on)     a phone started or stopped playing this lane
document.getElementById('mTv')?.click();
(() => {
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const clone = /clone/.test(location.pathname);
  const PATTERNS = ['Stripes', 'Dots', 'Checks', 'Zigzag', 'Grid', 'Waves'];
  const family = () => window.hhFamily ? hhFamily().members.map(m => ({ n: m.name, c: m.color, e: m.face, p: PATTERNS.indexOf(m.pattern), h: m.helper })) : read('hh-family')?.members || [{ n: 'Dad', c: '#414bc1', e: '👨' }, { n: 'Mom', c: '#a23304', e: '👩' }, { n: 'Ava', c: '#fffe30', e: '👧' }, { n: 'Leo', c: '#a1fffb', e: '👦' }];
  const guess = () => {
    const seats = read('hh-seats') || [0, 1, 2, 3], bot = +localStorage.getItem('hh-bot');
    return Array.from({ length: read(clone ? 'hh-clone' : 'hh-progress')?.players || 2 }, (_, i) => {
      const m = family()[seats[i]];
      return i + 1 === bot ? { name: 'Claude', color: '#d97757', face: '🤖', bot: true } : { name: m.n, color: m.c, face: m.e, member: seats[i] };
    });
  };
  const box = document.createElement('div'), line = document.createElement('div');
  box.id = 'hhScan'; line.id = 'hhLine'; box.hidden = line.hidden = true;
  box.innerHTML = '<b>Scan to play</b><svg shape-rendering="crispEdges"><path fill="#170d29"/></svg><i></i><span>or type this in the app</span><div id="hhCode"></div>';
  // Each phone that connects, with the badge it shows too, then the player it became.
  const crowd = document.createElement('div'), since = {};
  crowd.id = 'hhJoining'; crowd.hidden = true;
  document.body.append(box, line, crowd);
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let listed = '';
  const joining = (devices, lanes) => {
    const now = performance.now(), keys = devices.map(d => d.badge + d.device);
    for (const k of Object.keys(since)) if (!keys.includes(k)) delete since[k];
    const show = devices.filter((d, i) => {
      const s = since[keys[i]] ||= { lane: -1, at: now };
      if (s.lane !== d.lane) { s.lane = d.lane; s.at = now; }
      return !d.lane || now - s.at < 6000;
    }).slice(0, 6);
    const html = show.map(d => {
      const l = lanes[d.lane - 1], look = l && window.hhFamily && PATTERNS.includes(l.pattern) ? ' p' + l.pattern : '';
      return `<div class="${l ? 'in' + look : ''}"${l ? ` style="--c:${/^#[0-9a-f]{3,8}$/i.test(l.color) ? l.color : '#777'}"` : ''}><i>${esc(d.badge)}</i><span><small>${esc(d.device)}</small><b>${l ? esc(l.face + ' ' + l.name) : 'Who are you?'}</b></span></div>`;
    }).join('');
    if (html === listed) return;
    listed = crowd.innerHTML = html;
    crowd.hidden = !html;
  };
  let drawn = '', wanted = '';
  const draw = () => {
    if (drawn === wanted || !wanted || !window.hhQr) return;
    const q = hhQr(wanted), svg = box.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`);
    svg.firstChild.setAttribute('d', q.d);
    drawn = wanted;
  };
  const s = document.createElement('script'); s.src = 'qr.js'; s.onload = draw; document.head.append(s);

  // What the card on the TV says, so a phone can show the same choices as big buttons.
  const text = (el, q) => (q ? el.querySelector(q) : el)?.textContent.trim() || '';
  const tiles = c => [...c.querySelectorAll('.tile')].map(t => ({ j: t.dataset.j, name: text(t, '.ttab b'), level: text(t, '.ttab em'), icon: t.querySelector('.tic .bt') ? '🔘' : text(t, '.tic'), bonus: text(t, '.tart strong'), price: text(t, '.tbuy').replace('🪙', '').trim(), no: t.hasAttribute('data-no') }));
  // The shop a knocked-out player gets inside their own lane while the others play on. It shows a name, not a lane.
  const picks = lanes => [...document.querySelectorAll('.lpick')].filter(p => !p.hidden).map(p => ({ el: p, lane: lanes.findIndex(l => l.name === text(p, '.shead b')) + 1 }));
  // With many players the TV shows one tile each, so a phone gets all three from the game instead.
  const offers = p => p.tiles.map(t => ({ j: t.index, name: t.name, level: String(t.level), icon: t.id !== 'b' && /^\p{Extended_Pictographic}/u.test(t.icon) ? t.icon : '', bonus: '', price: t.max ? 'MAX' : String(t.cost), no: !t.canBuy }));
  // The game says what is on offer from v3.17 on. Older ones only draw it.
  const choices = lanes => window.hhPickState ? lanes.map((l, i) => l.bot ? null : hhPickState(i + 1)).filter(p => p && p.kind === 'lane').map(p => ({ lane: p.player, title: p.message, left: p.seconds, coins: String(p.coins), row: p.go, mk: mk(), items: offers(p) }))
    : picks(lanes).map(({ el, lane }) => ({ lane, title: text(el, '.lpm b'), left: +text(el, '.lpt') || 0, coins: text(el, '.shead .coin').replace('🪙', '').trim(), row: text(el, '.srow span'), mk: mk(), items: tiles(el) }));
  // Hits go to the phones as they happen, at most eight times a second for each lane.
  const hurt = {};
  addEventListener('hh', e => {
    const o = e.detail;
    if (o.type === 'new-game') return window.hhApp?.newGame?.();
    if (o.type !== 'house-hit' || !window.hhApp) return;
    const h = hurt[o.player] ||= { sum: 0, due: 0 };
    h.sum += o.amount;
    h.due ||= setTimeout(() => { hhApp.hit(o.player, Math.round(h.sum)); h.sum = h.due = 0; }, h.at && performance.now() - h.at < 125 ? 125 : 0);
    h.at = performance.now();
  });
  const shown = card => {
    const go = card.querySelector('#goBtn'), shop = card.querySelector('.shop');
    if (shop) return { mk: mk(), title: text(card, 'h2'), left: parseInt(text(card, '#shopT').replace(/\D+/g, '')) || 0, go: go && !go.hidden ? text(go) : '',
      shop: [...shop.querySelectorAll('.scol')].map(c => ({ lane: +c.dataset.l + 1, coins: text(c, '.shead .coin').replace('🪙', '').trim(), gain: text(c, '.gain'), ready: c.classList.contains('rdy'),
        row: text(c, '.srow span'), items: c.querySelector('.otile') && window.hhPickState?.(+c.dataset.l + 1)?.tiles ? offers(hhPickState(+c.dataset.l + 1)) : tiles(c) })) };
    return { title: text(card, 'h2'), note: card.querySelector('.alt.warn') && !card.querySelector('.menu') ? text(card, 'p') || [...card.querySelectorAll('.ngw, .ngl div')].map(e => text(e)).join('\n') : '', go: go && !go.hidden ? text(go) : '', typing: !!card.querySelector('input'), names: !!card.querySelector('.fed, .kbd'),
      rows: [...card.querySelectorAll('.mrow')].map(r => ({ k: r.dataset.k, label: text(r, 'small'), value: text(r, 'b') })),
      alts: [...card.querySelectorAll('.alt')].map(a => ({ a: a.dataset.a, text: text(a), warn: a.classList.contains('warn') })) };
  };
  // A phone used one of them. lane counts from 1.
  window.hhTap = (lane, kind, arg, step) => {
    const card = document.getElementById('card'), open = !document.getElementById('over').hidden, find = q => card.querySelector(q);
    if (kind === 'menu') { if (!open) { if (window.hhMenu) hhMenu(Math.max(1, lane)); else document.getElementById('bMenu')?.click(); } return; }
    if (kind === 'pick') { if (window.hhPick) { hhPick(lane, +arg); return; } picks(hhLanes()).find(p => p.lane === lane)?.el.querySelector(`[data-j="${arg}"]`)?.click(); return; }
    if (!open) return;
    // the game asks everyone first, and names the player who wants it
    if (kind === 'alt' && arg === 'restart' && window.hhNewGame) return void hhNewGame(Math.max(1, lane));
    if (kind === 'shop' && window.hhPick && card.querySelector('.otile')) return void hhPick(lane, +arg);
    const el = kind === 'row' ? find(`.mrow[data-k="${arg}"]`) : kind === 'alt' ? find(`.alt[data-a="${arg}"]`) : kind === 'shop' ? find(`.scol[data-l="${lane - 1}"] [data-j="${arg}"]`) : find('#goBtn');
    if (!el || el.hidden) return;
    // a row goes down when its left half is clicked and up on its right half
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + r.width * (step < 0 ? .1 : .9), clientY: r.top + r.height / 2 }));
  };

  // The helpers the game draws itself, small, so a phone shows the same Buddy and Leo as the TV.
  window.hhArt = () => {
    if (!window.hhHelperSprite) return null;
    return JSON.stringify(Object.fromEntries(['dog', 'cat'].map(k => {
      const c = document.createElement('canvas');
      c.width = c.height = 112;
      c.getContext('2d').drawImage(hhHelperSprite(k), 0, 0, 112, 112);
      return [k, c.toDataURL('image/webp', .85)];
    }).concat(money())));
  };
  // The money the game draws (buttons or coins, its Money setting), and which one it is. Every shop says which, too.
  // The game puts its money picture in the page's --btn and keeps the choice in localStorage (from v3.39; v3.38 has buttons only).
  const btn = () => (getComputedStyle(document.documentElement).getPropertyValue('--btn').match(/url\("?(data:image\/png;base64,[\w+/=]+)"?\)/) || [])[1];
  const mk = () => { if (!btn()) return ''; try { return localStorage.getItem('hh-money') === 'coins' ? 'coins' : 'buttons'; } catch { return 'buttons'; } };
  const money = () => {
    const u = btn();
    return u && u.length < 30_000 ? [['money', u], ['mk', mk()]] : [];
  };

  // A phone changed a name, a face, a color or its helper. Only what the game itself offers gets through.
  window.hhName = (who, what, value) => {
    const f = window.hhSetMember && hhFamily();
    if (!f) return;
    if (what === 'helper' || what === 'hname') {
      value = value.trim().slice(0, 10);
      if (who === 'p' || !value || what === 'helper' && !f.helpers?.some(h => h.kind === value)) return;
      return void hhSetMember(+who, { helper: what === 'helper' ? { kind: value } : { name: value } });
    }
    if (what === 'name' ? !(value = value.trim().slice(0, 10)) : !f[what + 's']?.includes(value)) return;
    hhSetMember(who === 'p' ? 'pet' : +who, { [what]: value });
  };

  const phoneOn = [];
  // The app calls this a few times a second with its address and how many phones are on, and reads back the screen.
  window.hhPhones = (url, count, steered = [], code = '', devices = []) => {
    for (let lane = 1; lane <= 6; lane++) {
      const on = steered.includes(lane);
      if (window.hhPhone && on !== !!phoneOn[lane]) { phoneOn[lane] = on; hhPhone(lane, on); }
    }
    const menu = !document.getElementById('over').hidden, card = document.getElementById('card'), lanes = window.hhLanes ? hhLanes() : guess();
    wanted = url; draw();
    const short = url.replace(/^https?:\/\//, '').replace(/\/controller\.html$/, '/');
    box.hidden = !(menu && url && drawn && !card.classList.contains('wide'));
    document.body.classList.toggle('hh-scan', !box.hidden);
    line.hidden = !(!menu && url && window.hhLanes && lanes.some(l => l.auto && !l.bot));
    box.querySelector('i').textContent = short;
    const digits = box.querySelector('#hhCode');
    if (digits.textContent !== code) digits.innerHTML = [...code].map(d => `<b>${d}</b>`).join('');
    digits.hidden = digits.previousElementSibling.hidden = !code;
    line.textContent = 'Play with your phone: ' + short + (code ? ' or app code ' + code : '');
    crowd.classList.toggle('menu', menu);
    joining(devices, lanes);
    // saved the moment it changes, while the lanes wait for the next round
    const players = +localStorage.getItem('hh-players') || read(clone ? 'hh-clone' : 'hh-progress')?.players;
    return JSON.stringify({ menu, players, style: window.hhStyle ? hhStyle() : null, card: menu ? shown(card) : null, picks: choices(lanes), aim: !!window.onRemoteAim, sit: !!window.hhSit, join: !!window.hhJoin, family: family().map(m => ({ name: m.n, color: m.c, face: m.e, pattern: PATTERNS[m.p], helper: m.h })), ...(window.hhSetMember && (f => ({ pet: f.pet, faces: f.faces, colors: f.colors, patterns: f.patterns, helpers: f.helpers, swaps: f.swaps }))(hhFamily())),
      max: !clone && window.hhFamily && hhFamily().patterns && localStorage.getItem('hh-team') === '1' ? 6 : 4,
      lanes: lanes.map(l => ({ helper: { name: read('hh-family')?.pet || 'Buddy', kind: 'dog', icon: '🐶' }, ...l, pattern: l.pattern || PATTERNS[family()[l.member]?.p], charge: l.charge == null ? -1 : Math.floor(l.charge / 5) * 5 })) });
  };
})();
