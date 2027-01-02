// Casting a game to a TV with Google Cast. The same file sits in every game of the family party kit.
//
// The TV side (a Cast receiver page) tells each phone that casts it how to reach the game's room: { secret, name }.
// The phone side stores that the way its controller already does and connects through link.js, so the phone that
// casts becomes the first controller and everyone else joins with the code on the TV.
// Casting works from Chrome on Android and on computers. iPhones and iPads can't cast a web page, but can join by code.
(() => {
  const NS = 'urn:x-cast:party.link';

  /**
   * TV side. info() gives { secret, name } once the game's room is open, or null until then.
   * One Cast app can hold several games: asked(game, soft) hears which one a phone wants, before it is answered. soft means
   * the phone only came back to its page, so nothing should change for it. An answer says which game it is for.
   * room(d, from, say) hears the Game Room's own messages (hhCastRoom below); say(d) answers that phone.
   */
  window.hhCastReceiver = (info, asked = () => {}, room = null) => {
    if (!window.cast || !cast.framework) return false;
    const ctx = cast.framework.CastReceiverContext.getInstance();
    const tell = (to, tries = 0) => {
      const i = info();
      if (i) ctx.sendCustomMessage(NS, to, i);
      else if (tries < 60) setTimeout(() => tell(to, tries + 1), 500);
    };
    ctx.addCustomMessageListener(NS, e => {
      let d = e.data; if (typeof d === 'string') try { d = JSON.parse(d); } catch { d = null; }
      if (room && d && d.want === 'room') return room(d, e.senderId, o => ctx.sendCustomMessage(NS, e.senderId, o));
      // (a page saved before games had names says none, and never changes a game that is on)
      const named = !!d && typeof d.game === 'string'; asked(named ? d.game : '', !named || !!d.soft); tell(e.senderId);
    });
    const o = new cast.framework.CastReceiverOptions();
    o.disableIdleTimeout = true; // a game has no video playing, and must not be closed for it
    o.skipPlayersLoad = true;
    o.customNamespaces = { [NS]: cast.framework.system.MessageType.JSON };
    ctx.start(o);
    return true;
  };

  /**
   * Phone side. Shows button once this browser can cast; a tap picks a TV and starts the game there.
   * joined({ secret, name }) runs when the TV answers, also when this phone comes back to a game it cast earlier.
   * game: which game to open, where the Cast app holds more than one.
   */
  window.hhCastSender = (appId, button, joined, game = '') => {
    button.hidden = true;
    let asked = null;
    const ask = (s, soft) => {
      if (!s || asked === s && soft) return;
      if (asked === s) return s.sendMessage(NS, { want: 'join', game }).catch(() => {});
      asked = s;
      s.addMessageListener(NS, (ns, text) => { try { const o = JSON.parse(text); if (o && typeof o.secret === 'string' && (o.game || '') === game) joined(o); } catch {} });
      s.sendMessage(NS, { want: 'join', game, soft: !!soft }).catch(() => {});
    };
    window.__onGCastApiAvailable = ok => {
      if (!ok) return;
      const F = cast.framework, c = F.CastContext.getInstance();
      c.setOptions({ receiverApplicationId: appId, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
      // Shown as soon as this browser can cast: Android often reports the TVs only once its picker is open.
      button.hidden = false;
      c.addEventListener(F.CastContextEventType.SESSION_STATE_CHANGED, e => {
        if (e.sessionState === F.SessionState.SESSION_STARTED) ask(c.getCurrentSession());
        if (e.sessionState === F.SessionState.SESSION_RESUMED) ask(c.getCurrentSession(), true);
      });
      button.addEventListener('click', () => { const s = c.getCurrentSession(); if (s) ask(s); else c.requestSession().catch(() => {}); });
      ask(c.getCurrentSession(), true);
    };
    const s = document.createElement('script');
    s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
    document.head.append(s);
  };

  /**
   * Phone side, for the Game Room (games/cast-room.js): one session in which the phone picks and changes the game.
   * on(what, d): 'able' this browser can cast, 'on' a TV is connected, 'off' it no longer is, 'say' the TV said d.
   * Returns { start(), stop(), send(d) }.
   */
  window.hhCastRoom = (appId, on) => {
    let c = null, s = null;
    const send = d => s ? s.sendMessage(NS, { want: 'room', ...d }).catch(() => {}) : Promise.resolve();
    const use = n => {
      if (!n || n === s) return;
      s = n; s.addMessageListener(NS, (ns, text) => { let d = null; try { d = JSON.parse(text); } catch {} if (n === s && d && d.room === 1) on('say', d); });
      on('on');
    };
    window.__onGCastApiAvailable = ok => {
      if (!ok) return;
      const F = cast.framework, S = F.SessionState; c = F.CastContext.getInstance();
      c.setOptions({ receiverApplicationId: appId, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
      c.addEventListener(F.CastContextEventType.SESSION_STATE_CHANGED, e => {
        if (e.sessionState === S.SESSION_STARTED || e.sessionState === S.SESSION_RESUMED) use(c.getCurrentSession());
        if (e.sessionState === S.SESSION_ENDED && s) { s = null; on('off'); }
      });
      on('able'); use(c.getCurrentSession());
    };
    const js = document.createElement('script');
    js.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
    document.head.append(js);
    return { send, start() { if (c && !s) c.requestSession().catch(() => {}); }, stop() { if (c) c.endCurrentSession(true); } };
  };
})();
