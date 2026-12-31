// Runs first in every page of a store app (play/sync.mjs puts it there). It tells the page where it is running and
// gives Android's Back button one thing to ask. window.thsApp is the app itself (GameActivity.java).
(() => {
  const app = window.thsApp; if (!app) return;
  const tv = app.tv(), here = document.currentScript.src;
  // Everything is already inside the app, so the website's offline copy is left out.
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('store app'));
  if (tv) {
    for (const k of ['FH_TV', 'SS_TV', 'LS_TV', 'RP_TV', 'CC_TV', 'SM_TV', 'rrTV']) window[k] = true;
    // Pages laid out 1280 wide draw at the screen's own resolution, not the TV's doubled one.
    if (document.currentScript.dataset.wide) Object.defineProperty(window, 'devicePixelRatio', { value: app.ratio() });
    // The TV drops 5 to 6% of a game's sound unless the browser is asked for the roomier 'playback' (the word: a number
    // doesn't help). The first sound in the app decides for every game after it, so no game may ask for the quick way here.
    // 'quicksound' anywhere in the address leaves it out, to compare.
    const Plain = window.AudioContext;
    if (Plain) window.AudioContext = class extends Plain { constructor(o) { super(/quicksound/.test(location.href) ? o : { latencyHint: 'playback', ...o }); } };
  }
  // The website's links between "play here" and "be a controller" lead nowhere in the app: phones scan the TV's code.
  const hide = document.createElement('style');
  hide.textContent = 'a[href^="controller.html"],a[href^="start.html"]{display:none!important}';
  document.head.append(hide);

  // Phones and tablets: a small i in the corner opens the privacy policy and credits. It goes away once someone plays.
  if (!tv) addEventListener('DOMContentLoaded', () => {
    const i = document.createElement('a'); i.href = new URL('about/', here).href + 'index.html'; i.textContent = 'i'; i.setAttribute('aria-label', 'Privacy and credits');
    i.style.cssText = 'position:fixed;left:0;bottom:0;z-index:9999;width:48px;height:48px;display:grid;place-items:center;font:italic 800 17px/1 Georgia,serif;text-decoration:none;color:#fff;background:radial-gradient(circle,#1c1530b0 0 13px,#0000 14px)';
    document.body.append(i);
    addEventListener('pointerup', e => { if (e.target !== i) i.remove(); }, true);
    for (const t of ['pointerdown', 'touchstart', 'touchend', 'click']) i.addEventListener(t, e => e.stopPropagation());
  });

  // Clunker Dash and House Horde ask their app a few things by these names.
  let top = true;
  window.rrApp = { address: () => '', name: () => 'TV', top: v => { top = !!v; }, quit: () => app.leave() };
  window.hhApp = window.hhApp || { address: () => '', hit() {}, newGame() {} };

  /** Back was pressed. True when the page used it; false lets the app go back to the picker, or close. */
  window.thsBack = () => {
    for (const f of ['fhBack', 'ssBack', 'lsBack', 'rpBack', 'ccBack', 'ftBack', 'hrBack', 'scBack', 'ttBack', 'smBack']) if (window[f]) return !!window[f]();
    if (window.rrShown || document.getElementById('titleMenu')) { // Clunker Dash
      if (top || !window.onRemoteKey) return false;
      onRemoteKey(1, 'Back', true); onRemoteKey(1, 'Back', false); return true;
    }
    if (window.hhMenu && document.getElementById('over')?.hidden) { hhMenu(1); return true; } // House Horde, mid-level: pause
    return false;
  };
  /** A press on the remote, for pages that only listen to a keyboard (the picker). */
  window.thsKey = (player, key, down) => {
    if (window.onRemoteKey) return onRemoteKey(player, key, down);
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key, bubbles: true, cancelable: true }));
  };
})();
