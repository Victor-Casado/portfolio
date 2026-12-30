// Goes in before the game: plays the recording back into it. The page around it owns the clock and calls __step(ms).
(() => {
  const P = window.__DEVO || parent.__DEVO, AIM = 1.2; // the zoom the match was played at; mouse moves are kept as distances from the player
  let vAbs = 0;
  performance.now = () => vAbs; Date.now = () => Math.round(1.7e12 + vAbs);
  const raf = new Map(); let rid = 0;
  window.requestAnimationFrame = (cb) => { raf.set(++rid, cb); return rid; };
  window.cancelAnimationFrame = (id) => raf.delete(id);
  const failed = () => { window.__failed = true; };
  window.addEventListener('error', failed, true); window.addEventListener('unhandledrejection', failed);
  let ws = null;
  window.WebSocket = class { constructor(u) { this.url = u; this.readyState = 0; ws = this; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); window.__wsReady = true; }, 0); } send() {} close() {} };
  window.WebSocket.OPEN = 1;
  const realFetch = window.fetch.bind(window);
  window.fetch = (u, o) => /\/devo\/me$/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ username: P.name }), { headers: { 'content-type': 'application/json' } })) : realFetch(u, o);
  const pos = (arr, t) => { let lo = 0, hi = arr.length - 1, i = 0; while (lo <= hi) { const k = (lo + hi) >> 1; if (arr[k].t <= t) { i = k; lo = k + 1; } else hi = k - 1; } const a = arr[i], b = arr[i + 1]; if (!b) return a.p; const k = Math.max(0, (t - a.t) / (b.t - a.t)); return { ...a.p, x: a.p.x + (b.p.x - a.p.x) * k, y: a.p.y + (b.p.y - a.p.y) * k }; };
  const life = (id) => { let h = 100, at = -1e9; for (const e of P.health) { if (e.t > vAbs) break; if (e.id === id) { h = e.h; at = e.t; } } return { h, at }; };
  const dispatch = (g, e) => {
    if (e.ty[0] === 'k') window.dispatchEvent(new KeyboardEvent(e.ty, { code: e.code, bubbles: true }));
    else window.dispatchEvent(new MouseEvent(e.ty, { clientX: g.app.screen.width / 2 + (e.dx || 0) * AIM - 8, clientY: g.app.screen.height / 2 + (e.dy || 0) * AIM - 8, button: 0, bubbles: true }));
  };
  // ---- the picture: both players in frame, however wide the screen is ----
  let cam = null, camT = 0;
  const alone = () => P.focus && P.focus.some(([a, b]) => vAbs >= a && vAbs < b); // moments that are only about Blue
  const frame = (g, me, them) => {
    const W = g.app.screen.width, H = g.app.screen.height, out = !them || !them.alive || alone(), dt = Math.max(0, vAbs - camT); camT = vAbs;
    const want = { x: out ? me.x : (me.x + them.x) / 2, y: out ? me.y : (me.y + them.y) / 2, z: out ? Math.min(W, H * 1.4) / 330 : Math.min(W / (Math.abs(me.x - them.x) + (W < 600 ? 115 : 150)), H / (Math.abs(me.y - them.y) + 170)) };
    const fly = P.show && W < 600 && vAbs >= P.marks.shot && vAbs < P.marks.end + 500 && them; // on a phone, stay with the last bullet
    if (fly) { const q = Math.min(1, (vAbs - P.marks.shot) / (P.marks.end - P.marks.shot)); want.x = me.x + 30 + (them.x - me.x - 30) * q; want.y = me.y + (them.y - me.y) * q; want.z = 1.35; }
    want.z = Math.max(.5, Math.min(2.3, want.z)); if (!cam) cam = want;
    const k = 1 - Math.exp(-dt / (W < 600 ? 90 : 200)), kz = 1 - Math.exp(-dt / (want.z < cam.z ? 260 : 800)); cam = { x: cam.x + (want.x - cam.x) * k, y: cam.y + (want.y - cam.y) * k, z: cam.z + (want.z - cam.z) * kz };
    const hw = W / 2 / cam.z, hh = H / 2 / cam.z, x = hw * 2 > 1900 ? 950 : Math.max(hw, Math.min(1900 - hw, cam.x)), y = hh * 2 > 820 ? 400 : Math.max(hh - 10, Math.min(810 - hh, cam.y));
    g.container.scale.set(cam.z); g.container.position.set(W / 2 - x * cam.z, H / 2 - y * cam.z);
  };
  const before = (g) => { g.zoomLevel = AIM; g.container.scale.set(AIM); };
  const after = (g) => {
    const lp = g.players.find((p) => p.username === P.name), rp = g.players.find((p) => p.username === P.opp), me = pos(P.moves, vAbs), them = pos(P.oppMoves, vAbs);
    // Both players stand where their own copies of the game had them, so the replay matches the match.
    if (lp && lp.alive) { lp.position.x = me.x; lp.position.y = me.y; lp.hitbox.x = me.x; lp.hitbox.y = me.y; lp.sprite.position.set(me.x, me.y); lp.updateTextPos(); }
    if (rp && them.alive !== false) rp.refresh({ health: rp.health, ...them });
    for (const p of g.players) { const l = life(p.username); p.health = l.h; p.updateHealthBar(); p.sprite.tint = vAbs - l.at < 130 ? 0xff7a6b : 0xffffff; }
    for (const { sprite: q } of g.structures) if (q && q.zIndex > 3) { const hides = [me, rp && them].some((p) => p && p.x > q.x - 8 && p.x < q.x + q.width + 8 && p.y > q.y - 8 && p.y < q.y + q.height + 8); q.alpha += ((hides ? (P.show ? .8 : .4) : 1) - q.alpha) * .15; }
    if (lp && lp.inventoryContainer) { lp.inventoryContainer.visible = !window.__ended && !(P.show && vAbs < P.marks.gun1 - 60); const W = g.app.screen.width, H = g.app.screen.height, k = W < 600 || H < 260 ? .6 : 1; lp.inventoryContainer.scale.set(k); lp.inventoryContainer.position.set(W * (1 - k), H * (1 - k)); } // smaller gun slots on a phone, either way up
    const n = document.getElementById('playerCountDisplay'); if (n && P.show) n.style.fontFamily = 'Verdana, sans-serif', n.style.fontSize = '15px', n.style.display = vAbs < P.show[0][2] + 500 ? '' : 'none'; // the game's own "2/2 players in room"
    frame(g, me, rp || (P.show && (vAbs < P.marks.join || vAbs < P.marks.end + 500)) ? { ...them, alive: true } : null);
  };
  let hooked = false, ii = 0, mi = 0;
  window.__life = (id) => Math.max(0, life(id).h);
  window.__step = (t) => {
    const g = window.__game;
    if (!hooked && g) { hooked = true; g.app.ticker.add(() => before(g), null, 50); g.app.ticker.add(() => after(g), null, -10); }
    for (;;) {
      const a = P.input[ii], b = P.in[mi], ta = a ? a.t : Infinity, tb = b && ws && ws.onmessage ? b.t : Infinity;
      if (Math.min(ta, tb) > t) break;
      if (ta <= tb) { vAbs = ta; dispatch(g, a); ii++; } else { vAbs = tb; ws.onmessage({ data: b.d }); mi++; }
    }
    vAbs = t; const cbs = [...raf.values()]; raf.clear(); for (const cb of cbs) cb(vAbs);
  };
  window.__reframe = () => { cam = null; };
  // The game's own resize waits for the next step, which a paused match doesn't take.
  window.addEventListener('resize', () => {
    if (!hooked) return;
    const g = window.__game;
    g.app.resize();
    g.localPlayer?.inventoryUI(); // Slot positions are relative to the viewport, even while paused.
    cam = null;
    after(g);
    g.app.render();
  });
})();
