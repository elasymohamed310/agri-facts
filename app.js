/* حقل — منطق الموقع */
(() => {
  'use strict';

  const TOTAL = 1000;
  const CATS = [
    { name: 'التربة', color: '#8a6a3d' },
    { name: 'المياه والري', color: '#2b7fb8' },
    { name: 'تغذية النبات', color: '#4b8f3a' },
    { name: 'وقاية المحاصيل', color: '#b5553b' },
    { name: 'إنتاج المحصول', color: '#7a5aa8' },
    { name: 'بعد الحصاد والتخزين', color: '#b07d1f' },
    { name: 'جودة وسلامة الغذاء', color: '#1f6b8a' },
    { name: 'إنتاج حيواني', color: '#8c5470' }
  ];
  const CAT_COLOR = Object.fromEntries(CATS.map(c => [c.name, c.color]));

  const AR = '٠١٢٣٤٥٦٧٨٩';
  const toAr = n => String(n).replace(/\d/g, d => AR[+d]);
  const fmt = n => toAr(String(n));
  // أرقام النصوص المعروضة عربية، ما عدا أكواد المعايير واللوائح والأسماء اللاتينية (ISO 22000:2018، CXS 193-1995، 21 CFR 117.35)
  const CODE_RE = /\b\d[\d.]*\s+(?:CFR|ISO|CXS)\b[\s\-–]?\d[\w.:\-\/]*|\b(?:ISO|CXS|CFR|EC|EU|EN|GB|NIST|ASTM|NSF|FAO|FDA|USDA|WHO|EFSA|FSA|GMP|HACCP)[\s\-–]?\d[\w.:\-\/]*|\bFood Code\s+\d[\w.\-]*|\b\d+(?:\.\d+)+\s+[a-z]\d+\b|\b[A-Za-z][A-Za-z.\-]*-\d[\w.\-]*|\bHandbook\s+\d+|\b\d{3,4}\/\d{3,4}\b/gi;
  function arText(s) {
    if (s == null) return '';
    const keep = [];
    // أي حاجة بين {{ }} بتتعرض زي ما هي بالحرف (قيم لازم تفضل لاتيني: 20% P₂O₅، 8.8%)
    let out = String(s).replace(/\{\{([^}]*)\}\}/g, (m, inner) => {
      keep.push(inner);
      return String.fromCharCode(0xE000 + keep.length - 1);
    });
    out = out.replace(CODE_RE, m => {
      keep.push(m);
      return String.fromCharCode(0xE000 + keep.length - 1);
    });
    out = out.replace(/[0-9]+(?:\.[0-9]+)?/g, (m, off, str) => {
      const p = str[off - 1], n = str[off + m.length];
      if (p && /[A-Za-z]/.test(p)) return m;   // ET0, c16, O157
      if (n && /[A-Za-z]/.test(n)) return m;
      return m.replace(/[0-9]/g, d => AR[+d]);
    });
    // الأكواد اللاتينية بتتحاط بعوازل اتجاه عشان تترسم صح جوه نص عربي (21 CFR 117.35 مش CFR 21)
    out = out.replace(/[\uE000-\uF8FF]/g, ch => '\u2066' + keep[ch.charCodeAt(0) - 0xE000] + '\u2069');
    // الفاصلة العشرية العربية ٫ بدل النقطة، بين رقمين عربيين
    out = out.replace(/([٠-٩])\.(?=[٠-٩])/g, '$1\u066B');
    // قيم الرموز العلمية تفضل لاتيني (pH 5.5، EC 1.2، Brix 12، N-P-K 20-10-10، aw 0.85)
    out = latinizeTech(out);
    // الرقم يفضل ملزوق بالكلمة اللاتينية اللي قبله ومش بينزل سطر لوحده (pH 5.5)
    return out.replace(/([A-Za-z]) (?=[٠-٩0-9])/g, '$1\u00A0');
  }

  // الرموز العلمية اللي قيمها بتتكتب لاتيني زي الأصل، لأن ٥ في العربي الهندي بتتقرا ٠
  const TECH_SYM = '(?:pH|PH|ECw|EC|Brix|N-P-K|NPK|aw|THI)';
  // الوحدات اللي لو جت بعد الرقم تبقى قيمة عادية، فبتفضل عربي (٧ ثواني، ١٠٠°ف، ٨٪)
  const TECH_UNIT = /^(?:\s*[٪%°]|\s*(?:جزء|ثواني|ثانية|دقايق|دقيقة|دقائق|ساعات|ساعة|أيام|يوم|أسبوع|أسابيع|شهور|شهر|سنين|سنة|جم|كجم|كيلو|لتر|مل|طن|هكتار|فدان|سم|مم|متر|بوصة|درجة)(?![\u0621-\u064A]))/;
  // كلمات لو جت قبل الرقم تبقى أرقام مواد وبنود مش قيم، فبتفضل عربي (المادة ٥)
  const NOT_VALUE = /(?:المادة|المادتين|البند|الجدول|رقم|الفصل|القسم|المعادلة|الفئة)\s*$/;
  function latinizeTech(s) {
    const conv = t => t.replace(/[٠-٩]/g, d => String(AR.indexOf(d))).replace(/\u066B/g, '.');
    // الرقم اللي بعد الرمز في نفس الجملة
    const tail = new RegExp('(' + TECH_SYM + ')([^\\n.؟!؛]{0,200})', 'g');
    s = s.replace(tail, (m, sym, rest) => sym + rest.replace(/[٠-٩]+(?:[٫][٠-٩]+)?/g, (n, off, str) => {
      if (TECH_UNIT.test(str.slice(off + n.length))) return n;
      if (NOT_VALUE.test(str.slice(Math.max(0, off - 12), off))) return n;
      return conv(n);
    }));
    // الرقم اللي قبل الرمز بشوية كلام عربي (حد الـ4.6 في الـpH)
    const lead = new RegExp('([٠-٩]+(?:[٫][٠-٩]+)?)([\\s\\u0621-\\u064A\\u0640]{0,10}?)((?:الـ|لـ)?' + TECH_SYM + ')', 'g');
    return s.replace(lead, (m, n, gap, sym) => (TECH_UNIT.test(gap) || NOT_VALUE.test(gap) ? n : conv(n)) + gap + sym);
  }

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const STORE_DONE = 'haql.done.v1';
  const STORE_THEME = 'haql.theme';

  let FACTS = [];
  let done = new Set();
  let state = { cat: null, view: 'all', q: '' };
  let viewList = [];
  let current = null;

  /* ---------- theme ---------- */
  const savedTheme = localStorage.getItem(STORE_THEME);
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  else if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';
  $('theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(STORE_THEME, next);
  });

  /* ---------- reviewed set ---------- */
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_DONE) || '[]');
    if (Array.isArray(raw)) done = new Set(raw.filter(x => typeof x === 'number'));
  } catch (_) { done = new Set(); }
  const saveDone = () => {
    try { localStorage.setItem(STORE_DONE, JSON.stringify([...done])); } catch (_) {}
  };

  /* ---------- text search ---------- */
  const norm = s => (s || '')
    .toString()
    .replace(/[\u0610-\u061A\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, d => String(AR.indexOf(d)))
    .replace(/\u066B/g, '.')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const haystack = f => norm([
    f.n, f.title, f.category, f.body.join(' '), f.example || '', f.source ? f.source.name : ''
  ].join(' '));

  /* ---------- render ---------- */
  function updateProgress() {
    const n = FACTS.length;
    const pct = n ? (n / TOTAL) * 100 : 0;
    $('count').textContent = fmt(n);
    $('pct').textContent = arText(pct.toFixed(1).replace('.0', '')) + '٪';
    $('left').textContent = 'متبقي ' + fmt(TOTAL - n);
    $('barFill').style.width = Math.max(pct, 0.6) + '%';
    $('reviewed').textContent = 'راجعت ' + fmt(done.size) + ' من ' + fmt(n);
  }

  function buildChips() {
    const box = $('cats');
    box.textContent = '';
    const all = el('button', 'chip' + (state.cat === null ? ' is-on' : ''));
    all.type = 'button';
    all.append(el('span', 'dot'));
    all.append(document.createTextNode('الكل'));
    all.append(el('span', 'c', fmt(FACTS.length)));
    all.addEventListener('click', () => { state.cat = null; buildChips(); apply(); });
    box.append(all);

    for (const c of CATS) {
      const count = FACTS.filter(f => f.category === c.name).length;
      if (!count) continue;
      const b = el('button', 'chip' + (state.cat === c.name ? ' is-on' : ''));
      b.type = 'button';
      b.style.setProperty('--c', c.color);
      const dot = el('span', 'dot');
      b.append(dot, document.createTextNode(c.name), el('span', 'c', fmt(count)));
      b.addEventListener('click', () => {
        state.cat = state.cat === c.name ? null : c.name;
        buildChips(); apply();
      });
      box.append(b);
    }
  }

  function filtered() {
    const q = norm(state.q);
    const list = FACTS.filter(f => {
      if (state.cat && f.category !== state.cat) return false;
      if (state.view === 'todo' && done.has(f.n)) return false;
      if (state.view === 'done' && !done.has(f.n)) return false;
      if (!q) return true;
      if (/^\d+$/.test(q) && String(f.n) === q) return true;
      return haystack(f).includes(q);
    });
    // لو البحث رقم: المعلومة اللي رقمها هو ده تيجي الأول
    if (/^\d+$/.test(q)) list.sort((a, b) => (String(b.n) === q) - (String(a.n) === q));
    return list;
  }

  function card(f) {
    const b = el('button', 'card' + (done.has(f.n) ? ' is-done' : ''));
    b.type = 'button';
    b.style.setProperty('--c', CAT_COLOR[f.category] || '#1f6b4f');

    const top = el('div', 'card-top');
    top.append(el('span', 'num', 'معلومة ' + fmt(f.n)), el('span', 'cat-tag', f.category));
    if (done.has(f.n)) top.append(el('span', 'badge-done', '✓'));
    b.append(top);

    b.append(el('h3', null, arText(f.title)));
    const text = f.body.slice(1).join(' ') || f.body[0] || '';
    b.append(el('p', null, arText(text)));

    const foot = el('div', 'card-foot');
    foot.append(el('span', 'src', f.source ? arText(f.source.name) : 'بدون مصدر مكتوب'));
    foot.append(el('span', null, f.example ? 'فيه مثال' : ''));
    b.append(foot);

    b.addEventListener('click', () => open(f.n));
    return b;
  }

  function apply() {
    viewList = filtered();
    const grid = $('grid');
    grid.textContent = '';
    const frag = document.createDocumentFragment();
    for (const f of viewList) frag.append(card(f));
    grid.append(frag);
    $('empty').hidden = viewList.length > 0;

    const parts = [];
    if (state.q) parts.push('نتيجة البحث: ' + fmt(viewList.length));
    else parts.push(fmt(viewList.length) + ' معلومة');
    if (state.cat) parts.push('في ' + state.cat);
    if (state.view === 'todo') parts.push('· لسه تراجعها');
    if (state.view === 'done') parts.push('· خلصتها');
    $('resultLine').textContent = parts.join(' ');
    updateProgress();
  }

  /* ---------- detail sheet ---------- */
  const sheet = $('sheet');

  function open(n) {
    const f = FACTS.find(x => x.n === n);
    if (!f) return;
    current = n;
    $('dNum').textContent = 'معلومة ' + fmt(f.n);
    $('dNum').style.setProperty('--c', CAT_COLOR[f.category] || '#1f6b4f');
    $('dCat').textContent = f.category;
    $('dTitle').textContent = arText(f.title);

    const body = $('dBody');
    body.textContent = '';
    f.body.forEach((p, i) => {
      if (i === 0 && p.length < 40) return; // عنوان قصير مكرر مع العنوان
      body.append(el('p', null, arText(i === 0 ? p.replace(/[:：]\s*$/, '') : p)));
    });

    const exWrap = $('dExWrap');
    if (f.example) { $('dEx').textContent = arText(f.example); exWrap.hidden = false; }
    else exWrap.hidden = true;

    const src = $('dSrcWrap');
    src.textContent = '';
    if (f.source) {
      src.append(document.createTextNode('المصدر: '));
      if (f.source.url) {
        const a = el('a', null, arText(f.source.name));
        a.href = f.source.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        src.append(a);
      } else {
        src.append(el('b', 'no-url', arText(f.source.name)));
        src.append(document.createTextNode(' — مذكور في الشرح من غير رابط'));
      }
    } else {
      src.append(document.createTextNode('المصدر مش مكتوب في الرسالة الأصلية.'));
    }

    paintMark();
    if (!sheet.open) sheet.showModal();
    sheet.querySelector('.sheet-inner').scrollTop = 0;
    if (location.hash !== '#/fact/' + n) history.replaceState(null, '', '#/fact/' + n);
  }

  function paintMark() {
    const b = $('mark');
    const isDone = done.has(current);
    b.classList.toggle('is-done', isDone);
    b.textContent = isDone ? '✓ خلصتها (اضغط للتراجع)' : 'خلصتها ✓';
  }

  function close() {
    if (sheet.open) sheet.close();
    current = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  function step(dir) {
    if (!viewList.length || current == null) return;
    let i = viewList.findIndex(f => f.n === current);
    if (i < 0) i = 0;
    const next = viewList[(i + dir + viewList.length) % viewList.length];
    open(next.n);
  }

  $('close').addEventListener('click', close);
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  sheet.addEventListener('cancel', e => { e.preventDefault(); close(); });
  $('mark').addEventListener('click', () => {
    if (current == null) return;
    if (done.has(current)) done.delete(current); else done.add(current);
    saveDone(); paintMark(); apply();
  });
  $('next').addEventListener('click', () => step(1));
  $('prev').addEventListener('click', () => step(-1));
  document.addEventListener('keydown', e => {
    if (!sheet.open) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); }
  });

  /* ---------- search + views ---------- */
  let timer;
  $('q').addEventListener('input', e => {
    const v = e.target.value;
    $('clear').hidden = !v;
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = v; apply(); }, 110);
  });
  $('clear').addEventListener('click', () => {
    $('q').value = ''; $('clear').hidden = true; state.q = ''; apply(); $('q').focus();
  });
  document.querySelectorAll('.seg-btn').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn').forEach(x => {
        x.classList.toggle('is-on', x === b);
        x.setAttribute('aria-selected', x === b ? 'true' : 'false');
      });
      state.view = b.dataset.view;
      apply();
    });
  });

  $('random').addEventListener('click', () => {
    const pool = FACTS.filter(f => !done.has(f.n));
    const list = pool.length ? pool : FACTS;
    if (!list.length) return;
    open(list[Math.floor(Math.random() * list.length)].n);
  });

  /* ---------- offline ---------- */
  const netState = () => { $('offlineState').textContent = navigator.onLine ? 'متصل' : 'أوفلاين'; };
  addEventListener('online', netState);
  addEventListener('offline', netState);
  netState();

  if ('serviceWorker' in navigator) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  /* ---------- boot ---------- */
  fetch('data/facts.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error('data'); return r.json(); })
    .then(data => {
      FACTS = data.sort((a, b) => a.n - b.n);
      $('q').placeholder = 'دوّر في ' + fmt(FACTS.length) + ' معلومة… (كلمة أو رقم)';
      buildChips();
      apply();
      const m = location.hash.match(/^#\/fact\/(\d+)$/);
      if (m) open(+m[1]);
    })
    .catch(() => {
      $('resultLine').textContent = 'تعذّر تحميل المعلومات. اتأكد إنك فتحت الموقع مرة وهو متصل.';
      $('empty').hidden = false;
      $('empty').textContent = 'البيانات مش متاحة أوفلاين لسه.';
    });
})();
