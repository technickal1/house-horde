// Casting from the Game Room: pick a TV once, then tap a game and it opens there, and this phone becomes its controller.
// A game's controller page sits in a frame under a small bar, so the Cast session stays alive and "Games" leads back to
// the list. Leap Street and Sew Many have no controller page: for them the phone is a TV remote, its presses sent over Cast.
// The TV's side and the messages are in ../cast/index.html.
'use strict';
(() => {
  if (onCast) return; // this is the TV showing the list
  const $ = i => document.getElementById(i), CLUNKER = 'https://tv.clunkerdash.com/';
  const game = a => a.dataset.k === 'hh' ? 'house-horde' : a.dataset.k === 'cd' ? 'clunker-dash' : a.getAttribute('href').split('/')[1];
  const ALL = new Map(cards.map(a => [game(a), a.querySelector('b').textContent]));
  const PAD_ONLY = ['leap-street', 'sew-many'];
  const PAD_TOO = ['sprout-swap', 'riff-pals', 'fence-hoppers', 'crosswalk-crew', 'fire-truck-crew', 'home-run-crew', 'tinsel-time']; // these take a remote as well
  let on = false, tv = { now: '' }, wanted = '', shown = '', late = 0, page = null;

  const show = (e, yes) => { $(e).hidden = !yes; };
  function draw(say) {
    const name = ALL.get(tv.now); document.body.classList.toggle('casting', on);
    show('castTo', !on); show('tvStop', on); show('tvSay', on); show('tvPlay', on && !!name && tv.ready && !wanted); show('onTv', true);
    $('tvSay').textContent = say || (wanted ? `Opening ${ALL.get(wanted)} on the TV…` : name ? `On the TV: ${name}` : 'Tap a game to play it on the TV');
    fit();
  }
  /** The phone as this game's controller, or its remote. */
  function play(g) {
    shown = g; $('playName').textContent = ALL.get(g); if (page) page.remove(); page = null;
    const pad = PAD_ONLY.includes(g); show('swap', PAD_TOO.includes(g)); $('swap').textContent = 'Remote'; show('pad', pad);
    if (!pad) {
      if (g === 'house-horde') try { localStorage.setItem('hh-c-tv', JSON.stringify({ secret: tv.secret, name: 'House Horde TV' })); sessionStorage.removeItem('hh-bye'); } catch (e) { /* private mode: type the code */ }
      page = document.createElement('iframe'); page.allow = 'autoplay; fullscreen; screen-wake-lock; vibrate; accelerometer; gyroscope; magnetometer'; page.title = ALL.get(g) + ' controller';
      page.src = (g === 'clunker-dash' ? CLUNKER : g === 'house-horde' ? '../' : `../${g}/`) + 'controller.html' + (tv.ticket ? '#' + tv.ticket : ''); $('play').append(page);
      if (tv.ticket && g !== 'clunker-dash') again(page, 4);
    }
    if ($('play').hidden) { show('play', true); history.pushState({ play: 1 }, ''); } // the phone's own Back closes it
  }
  /** A slow TV may still be loading when the phone first tries, and a controller page tries its ticket only once (12 s). It
   *  drops the ticket from its address when it is in, so while that is still there, try again. */
  function again(f, left) {
    setTimeout(() => {
      if (f !== page || !left) return; let out = false; try { out = f.contentWindow.location.hash.length > 5; } catch (e) { /* not ours to see */ }
      if (out) { f.contentWindow.location.reload(); again(f, left - 1); }
    }, 14000);
  }
  function close() { lift(); shown = ''; show('play', false); if (page) page.remove(); page = null; draw(); }
  const leave = () => { if (history.state && history.state.play) history.back(); else close(); };
  addEventListener('popstate', () => { if (shown) close(); });
  if (history.state && history.state.play) history.replaceState(null, '');

  function heard(d) {
    const g = ALL.has(d.now) ? d.now : ''; clearTimeout(late);
    tv = { now: g, ready: d.ready === true, ticket: /^[\w-]{22}$/.test(d.ticket) ? d.ticket : '', secret: /^[0-9a-f]{40}$/.test(d.secret) ? d.secret : '' };
    if (tv.ready && !PAD_ONLY.includes(g) && !tv.ticket && !tv.secret) tv.ready = false;
    if (wanted && g !== wanted) wanted = ''; // somebody else picked another one
    if (shown && !g) leave();
    else if (tv.ready && (wanted === g || shown && shown !== g)) { wanted = ''; play(g); } // also when another phone changes the game
    else if (!tv.ready && g) slow('This is taking long. Tap the game again, or stop casting and start over');
    draw();
  }
  function slow(say) { clearTimeout(late); late = setTimeout(() => { wanted = ''; draw(say); }, 25000); }
  const room = hhCastRoom('FB7299FC', (what, d) => {
    if (what === 'able') draw();
    if (what === 'on') { on = true; tv = { now: '' }; slow('The TV isn’t answering. Stop casting and try again'); room.send({ do: 'hi' }); draw(); }
    if (what === 'off') { on = false; wanted = ''; clearTimeout(late); if (shown) leave(); draw(); }
    if (what === 'say') heard(d);
  });

  cards.forEach(a => a.addEventListener('click', e => {
    if (!on) return; e.preventDefault(); const g = game(a);
    if (tv.now === g && tv.ready) return play(g);
    wanted = g; slow('The TV isn’t answering. Stop casting and try again'); room.send({ do: 'open', game: g }); draw();
  }));
  $('castTo').onclick = () => room.start(); $('tvStop').onclick = () => room.stop();
  $('tvPlay').onclick = () => play(tv.now); $('toList').onclick = leave;
  $('swap').onclick = () => { lift(); const pad = $('pad').hidden; show('pad', pad); page.hidden = pad; $('swap').textContent = pad ? 'Controller' : 'Remote'; };

  // The remote. What is pressed is always let go again, also when the finger slides off or the phone sleeps.
  const held = new Map();
  const up = id => { const b = held.get(id); if (!b) return; held.delete(id); b.classList.remove('down'); if (b.dataset.k !== 'Back') room.send({ do: 'key', key: b.dataset.k, down: false }); };
  const lift = () => { for (const id of [...held.keys()]) up(id); };
  $('pad').addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (!b) return; e.preventDefault(); up(e.pointerId);
    held.set(e.pointerId, b); b.classList.add('down'); if (navigator.vibrate) navigator.vibrate(10);
    room.send(b.dataset.k === 'Back' ? { do: 'back' } : { do: 'key', key: b.dataset.k, down: true });
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => up(e.pointerId));
  document.addEventListener('visibilitychange', () => { if (document.hidden) lift(); });
  // Back from another page with this one kept as it was: its Cast connection may be gone, so start fresh.
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
