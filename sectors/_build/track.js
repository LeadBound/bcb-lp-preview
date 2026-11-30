/* BCB sector pages: per-lead tracking (29.11.2026). Built from the client-landing-pages skill's scripts/track.js
 * (the send gate, §2a) and the Trivision / Magic AI form variant (running totals, leave): no Calendly, the actions
 * are the form ("לדבר עם מתן") and the WhatsApp button.
 * make_build.py / make_plot.py copy this file to _build/ and _plot/. Edit it here, then re-run them.
 * Configure on <html>: data-page="<sector slug>", data-endpoint="<n8n webhook>", data-lp-hosts="<prod host,…>".
 * The endpoint is used only on the production host, so the preview repo, local builds and the test scripts send nothing.
 * The link carries ?t=<opaque token> (never a name or an email).
 * The page does NOT decide who is human: every event carries the facts (sid, tz, lang, wd, inp, jump) and n8n decides
 * with the visitor's IP owner (tracking-alerts.md §2b). Every event also carries the visit's running totals
 * (active_s = seconds visible with real input in the last 60 s, scroll = deepest % reached).
 * Events: visit · engaged · scroll_30/50/90 · leave (tab hidden, only when something changed, at most every 30 s)
 * Actions (always sent, with or without a token): form_submit (+ the fields, in the POST body) · wa_click
 * The page calls them: window.LBT.submit(fields) after its own validation, window.LBT.wa(extra) before opening WhatsApp.
 * Tracking never breaks the page: every send is a fire-and-forget beacon inside try/catch.
 */
(function () {
  var H = document.documentElement;
  var HOSTS = (H.getAttribute('data-lp-hosts') || '').split(',');
  var ENDPOINT = HOSTS.indexOf(location.hostname) >= 0 ? (H.getAttribute('data-endpoint') || null) : null;
  var PAGE = H.getAttribute('data-page') || 'unknown';
  var token = (new URLSearchParams(location.search).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || null;
  var sid = Math.random().toString(36).slice(2, 10);   // one page load = one visit
  var t0 = Date.now();
  var sent = {};
  var human = false;
  var active = 0, lastMove = 0, maxScroll = 0, lastLeave = 0, lastLeaveState = '', firstScroll = 0;
  var ctx = { sid: sid, tz: '', lang: navigator.language || '', wd: !!navigator.webdriver, inp: '', jump: false };
  try { ctx.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }

  // Send gate (26.11.2026, skill scripts/track.js): an n8n execution is spent only on a page load that could be a person.
  // Mail-link scanners (Microsoft Defender / Safe Links above all) fake a mouse move and even scroll, so input
  // proves nothing, but they run in the time zone America/Los_Angeles and the browser knows its own zone.
  // Measured 12-26.11 on Trivision + Corz: this gate holds back 185 of 194 scanner loads and 0 of 31 people.
  // A load outside the zone still goes through after 20 active seconds and 30% scroll, and then everything it
  // held back is sent with the visit's current totals. Actions always go. A load without a token sends only the
  // actions (n8n drops the rest). n8n still classifies whatever arrives: the gate saves executions, it is not the
  // verdict. data-human-tz="off" turns it off (a campaign abroad); a comma list sets other zones.
  var ALWAYS = { form_submit: 1, wa_click: 1 };
  var ZONES = H.getAttribute('data-human-tz') || 'Asia/Jerusalem,Asia/Tel_Aviv';
  var open = ZONES === 'off' || ZONES.split(',').indexOf(ctx.tz) >= 0;
  var held = [];
  function beacon(body) {
    // A form body is CORS-safelisted, so the beacon needs no preflight; n8n reads it as body.d.
    try { navigator.sendBeacon(ENDPOINT, new URLSearchParams({ d: JSON.stringify(body) })); } catch (e) { /* never break the page */ }
  }
  function gate() {
    if (open || active < 20 || maxScroll < 30) return;
    open = true;
    held.splice(0).forEach(function (b) { b.active_s = active; b.scroll = maxScroll; beacon(b); });
  }

  function post(name, extra) {
    var x = { ms: Date.now() - t0 };
    for (var k in ctx) x[k] = ctx[k];
    for (var j in (extra || {})) x[j] = extra[j];
    var body = { event: name, t: token, page: PAGE, sid: sid, active_s: active, scroll: maxScroll, at: new Date().toISOString(), extra: x };
    if (!ENDPOINT) { console.info('[lp-track]', name, token || '(no token)'); return; }
    if (!token && !ALWAYS[name]) return;
    if (!open && !ALWAYS[name]) { if (name !== 'leave') held.push(body); return; }
    beacon(body);
  }
  function once(name, extra) {
    if (sent[name]) return;
    sent[name] = true;
    post(name, extra);
  }

  function scrollPct() {
    var h = document.documentElement;
    return Math.min(100, Math.round((h.scrollTop + innerHeight) / h.scrollHeight * 100));
  }
  once('visit');

  // The first REAL input of the load: a trusted pointer move with movement, wheel, touch or key. Scroll alone is not input.
  function moved(e) {
    if (e && e.isTrusted === false) return;
    if (e && e.type === 'pointermove' && !(e.movementX || e.movementY)) return;
    lastMove = Date.now();
    if (!human) { human = true; ctx.inp = e ? e.type : 'click'; maxScroll = Math.max(maxScroll, scrollPct()); once('engaged'); }
  }
  ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    addEventListener(ev, moved, { passive: true });
  });

  addEventListener('scroll', function () {
    var p = scrollPct();
    if (!firstScroll) firstScroll = Date.now();
    if (p > maxScroll) maxScroll = p;
    if (p >= 90 && !human && Date.now() - firstScroll < 800) ctx.jump = true;   // a scripted scroll-to-bottom
    if (maxScroll >= 30) once('scroll_30');
    if (maxScroll >= 50) once('scroll_50');
    if (maxScroll >= 90) once('scroll_90');
    gate();
  }, { passive: true });

  setInterval(function () {
    if (!human || document.visibilityState !== 'visible' || Date.now() - lastMove > 60000) return;
    active += 1;
    gate();
  }, 1000);

  addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'hidden' || !human || Date.now() - lastLeave < 30000) return;
    if (lastLeaveState === active + ':' + maxScroll) return;   // nothing new since the last leave
    lastLeaveState = active + ':' + maxScroll;
    lastLeave = Date.now();
    post('leave');
  });

  // Actions. Field values are capped and travel only in the POST body, never in a URL.
  function clean(o) {
    var r = {};
    for (var k in (o || {})) { var v = String(o[k] == null ? '' : o[k]).trim().slice(0, 80); if (v) r[k] = v; }
    return r;
  }
  // No fake input here: a real click or submit already brought a trusted pointerdown / touchstart / keydown, and a
  // scanner's scripted click must reach n8n without one (n8n judges a lone wa_click on exactly that).
  window.LBT = {
    submit: function (fields) { once('form_submit', clean(fields)); },
    wa: function (extra) { once('wa_click', clean(extra)); },
  };
})();
