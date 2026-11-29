/* Scroll hint (Niv 29.11): a bouncing finger + "גללו למטה" that appears ONLY when a visitor has started
   scrolling, then stops for a few seconds inside a pinned, scroll-driven section (where the page can look
   stuck), and has not reached the form yet. Never on load, never after the form was reached.
   Zones:  elements with [data-hint-zone].  End:  the element with [data-hint-end].
   Shared by both templates (build + plot). Copied into _build/ and _plot/ by the generators. */
(function () {
  'use strict';
  var IDLE_MS = 2500, START_PX = 60;  // no cap: Niv 29.11 stalled after the 4th show and saw nothing
  var zones = [].slice.call(document.querySelectorAll('[data-hint-zone]'));
  var end = document.querySelector('[data-hint-end]');
  if (!zones.length) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent =
    '.shint{position:fixed;left:20px;z-index:60;display:flex;align-items:center;gap:10px;padding:12px 20px 12px 14px;' +
    'background:rgba(11,11,11,.88);color:#ededed;border:0;border-inline-start:3px solid #f0b429;border-radius:3px;' +
    'font-family:inherit;font-weight:700;font-size:19px;line-height:1.2;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45);' +
    'opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .35s ease,transform .35s ease}' +
    '.shint.on{opacity:1;transform:none;pointer-events:auto}' +
    '.shint svg{width:36px;height:36px;flex:none;fill:#f0b429}' +
    '.shint.on svg{animation:shintBob 1.1s ease-in-out infinite}' +
    '@keyframes shintBob{0%,100%{transform:translateY(-3px)}50%{transform:translateY(6px)}}' +
    '@media (prefers-reduced-motion: reduce){.shint,.shint.on{transition:opacity .2s}.shint.on svg{animation:none}}' +
    '@media (max-width:760px){.shint{left:12px;font-size:15px;padding:9px 14px 9px 10px}}';
  document.head.appendChild(css);

  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'shint';
  // a hand pointing down (index finger), drawn inline so it needs no asset
  b.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7.2" y="1" width="10.6" height="2" rx="1"/><rect x="6" y="3.6" width="12.6" height="8.4" rx="3"/><rect x="6.4" y="8" width="4" height="15" rx="2"/><path d="M11.9 8.2v3.4M14.6 8.2v3.4M17 8.4v2.8" stroke="#0b0b0b" stroke-width="1" stroke-linecap="round" fill="none"/></svg>' +
    '<span class="he">גללו למטה</span><span class="en">Scroll down</span>';
  b.addEventListener('click', function () {
    hide();
    window.scrollBy({ top: Math.round(innerHeight * 0.7), behavior: reduce ? 'auto' : 'smooth' });
  });
  document.body.appendChild(b);

  // sit above whatever is fixed to the bottom of the screen (the draft banner)
  function place() {
    var lift = 0;
    [].forEach.call(document.body.children, function (el) {
      if (el === b) return;
      var s = getComputedStyle(el);
      if (s.position !== 'fixed' || s.display === 'none') return;
      var r = el.getBoundingClientRect();
      if (r.height > 0 && r.height < innerHeight * 0.3 && Math.abs(r.bottom - innerHeight) < 2) lift = Math.max(lift, r.height);
    });
    [].forEach.call(document.querySelectorAll('[data-hint-avoid]'), function (el) {
      var s = getComputedStyle(el), r = el.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || r.height === 0) return;
      if (r.top > innerHeight * 0.6 && r.top < innerHeight) lift = Math.max(lift, innerHeight - r.top);
    });
    b.style.bottom = (lift + 16) + 'px';
  }

  var started = false, reachedEnd = false, timer = 0;
  function hide() { b.classList.remove('on'); }
  function modalOpen() { return !!document.querySelector('dialog[open], [role="dialog"]:not([hidden])'); }
  function inZone() {
    var mid = innerHeight / 2;
    return zones.some(function (z) { var r = z.getBoundingClientRect(); return r.top <= mid && r.bottom >= innerHeight * 0.75; });
  }
  function checkEnd() {
    if (end && end.getBoundingClientRect().top < innerHeight * 0.9) reachedEnd = true;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) reachedEnd = true;
  }
  function stalled() {
    checkEnd();
    if (!started || reachedEnd || modalOpen() || !inZone()) return;
    place(); b.classList.add('on');
  }
  function onScroll() {
    if (scrollY > START_PX) started = true;
    checkEnd();
    hide();
    clearTimeout(timer);
    if (!reachedEnd) timer = setTimeout(stalled, IDLE_MS);
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', function () { if (b.classList.contains('on')) place(); });
})();
