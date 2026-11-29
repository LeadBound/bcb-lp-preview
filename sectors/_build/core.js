/* BCB landing pages: shared data + HE/EN toggle + WhatsApp + form. The form and the WhatsApp button report to n8n
 * through ../_build/track.js (window.LBT); the alerts go to WhatsApp from there. */
(function () {
  // Per-sector data is written into each page by make_build.py (window.SECTOR). Photos live in ../img/.
  const S = window.SECTOR;
  const PROJECTS = S.projects.map(p => Object.assign({}, p));
  PROJECTS.forEach(p => {
    p.imgs = Array.from({ length: p.n }, (_, i) => S.img + p.file + '-' + (i + 1));
    p.cover = p.imgs[(p.hero || 1) - 1];
  });
  // 2027 dates: research/shows (by-sector CSV + shows-2027-all.csv), picked per sector in sectors-build.json.
  const SHOWS = S.shows;
  const monthsTo = iso => {
    const d = new Date(iso), n = new Date();
    return Math.max(0, Math.round((d - n) / (1000 * 60 * 60 * 24 * 30.44)));
  };

  /* ---- language ---- */
  const DICT = {
    he: { name: 'שם', company: 'חברה', phone: 'טלפון', email: 'אימייל', show: 'באיזו תערוכה?', size: 'גודל ביתן משוער', other: 'תערוכה אחרת', unknown: 'עוד לא יודעים', pick: 'בחירה' },
    en: { name: 'Name', company: 'Company', phone: 'Phone', email: 'Email', show: 'Which show?', size: 'Approx. booth size', other: 'Another show', unknown: 'Not sure yet', pick: 'Select' },
  };
  function getLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'he') return q;
    try { const s = localStorage.getItem('bcb-lang'); if (s) return s; } catch (e) {}
    return 'he';
  }
  function setLang(l) {
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-ph]').forEach(el => { el.placeholder = DICT[l][el.dataset.ph] || ''; });
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = DICT[l][el.dataset.t] || el.textContent; });
    document.querySelectorAll('.lang-toggle button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    try { localStorage.setItem('bcb-lang', l); } catch (e) {}
    document.dispatchEvent(new CustomEvent('bcb:lang', { detail: l }));
  }

  /* ---- WhatsApp (Matan's number is not known yet) ---- */
  const WA = '972508680513'; // ⚠️ Matan's WhatsApp number, E.164 without "+", e.g. 9725XXXXXXXX
  function toast(msg) {
    let t = document.querySelector('.bcb-toast');
    if (!t) { t = document.createElement('div'); t.className = 'bcb-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3800);
  }
  function openWA(showName) {
    const l = document.documentElement.lang;
    const txt = l === 'he'
      ? `היי מתן, ראיתי את הביתנים שבניתם ${S.wa.he}.${showName ? ' אנחנו מציגים ב-' + showName + '.' : ''} אפשר לדבר?`
      : `Hi Matan, I saw the booths you built for ${S.wa.en}.${showName ? ' We are exhibiting at ' + showName + '.' : ''} Can we talk?`;
    if (!WA) { toast(l === 'he' ? '⚠️ טיוטה: מספר הוואטסאפ של מתן עוד לא הוכנס' : '⚠️ Draft: Matan\'s WhatsApp number is not set yet'); return; }
    try { if (window.LBT) window.LBT.wa({ show: showName || '' }); } catch (e) { /* tracking never blocks WhatsApp */ }
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(txt), '_blank', 'noopener');
  }

  /* ---- form: validates, reports the fields to n8n (track.js, POST body only), shows the thank-you state ---- */
  const optText = sel => (sel && sel.selectedIndex > 0 ? sel.options[sel.selectedIndex].textContent : '');
  function wireForm(form) {
    if (!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const bad = [...form.querySelectorAll('[required]')].filter(i => !i.value.trim());
      form.querySelectorAll('.err').forEach(x => x.classList.remove('err'));
      if (bad.length) { bad.forEach(i => i.closest('label')?.classList.add('err')); bad[0].focus(); return; }
      const email = form.querySelector('[type=email]'), phone = form.querySelector('[type=tel]');
      if (email && phone && !email.value.trim() && !phone.value.trim()) { phone.closest('label').classList.add('err'); phone.focus(); return; }
      const v = n => (form.elements[n] && form.elements[n].value || '').trim();
      try {
        if (window.LBT) window.LBT.submit({ name: v('name'), company: v('company'), role: v('role'), show: optText(form.elements.show),
          size: optText(form.elements.size), phone: v('phone'), email: v('email'), ui_lang: document.documentElement.lang });
      } catch (err) { /* tracking never blocks the thank-you */ }
      form.classList.add('sent');
      form.querySelector('.thanks')?.focus();
    });
  }

  window.BCB = { PROJECTS, SHOWS, monthsTo, setLang, getLang, openWA, wireForm, toast };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.lang-toggle button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
    document.querySelectorAll('[data-wa]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openWA(b.dataset.wa || ''); }));
    setLang(getLang());
  });
})();
