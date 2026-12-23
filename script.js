(() => {
  'use strict';
  const CFG = window.RA_CONFIG || {};
  const I18N = window.RA_I18N || { kk: {}, dyn: {}, words: {} };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸';
  const digits = (v) => String(v || '').replace(/\D/g, '');

  /* ---------- Сайт всегда открывается сверху ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  /* ---------- Язык ---------- */
  let lang = 'ru';
  try { if (localStorage.getItem('nm:lang') === 'kk') lang = 'kk'; } catch (e) {}
  const t = () => I18N.dyn[lang] || I18N.dyn.ru;
  const word = (v) => {
    if (lang !== 'kk') return v;
    const s = String(v || '').trim();
    const k = Object.keys(I18N.words).find((w) => s.toLowerCase().includes(w));
    if (!k) return s;
    const i = s.toLowerCase().indexOf(k);
    return s.slice(0, i) + I18N.words[k] + s.slice(i + k.length);
  };
  const applyLang = () => {
    document.documentElement.lang = lang === 'kk' ? 'kk' : 'ru';
    $$('[data-i18n]').forEach((el) => {
      if (el.dataset.ru == null) el.dataset.ru = el.textContent;
      const kk = I18N.kk[el.dataset.i18n];
      el.textContent = lang === 'kk' && kk ? kk : el.dataset.ru;
    });
    $$('[data-i18n-html]').forEach((el) => {
      if (el.dataset.ru == null) el.dataset.ru = el.innerHTML;
      const kk = I18N.kk[el.dataset.i18nHtml];
      el.innerHTML = lang === 'kk' && kk ? kk : el.dataset.ru;
    });
    $$('[data-i18n-ph]').forEach((el) => {
      if (el.dataset.ruPh == null) el.dataset.ruPh = el.getAttribute('placeholder') || '';
      const kk = I18N.kk[el.dataset.i18nPh];
      el.setAttribute('placeholder', lang === 'kk' && kk ? kk : el.dataset.ruPh);
    });
    $$('[data-i18n-aria]').forEach((el) => {
      if (el.dataset.ruAria == null) el.dataset.ruAria = el.getAttribute('aria-label') || '';
      const kk = I18N.kk[el.dataset.i18nAria];
      el.setAttribute('aria-label', lang === 'kk' && kk ? kk : el.dataset.ruAria);
    });
    $$('.lang__btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $$('[data-i18n-alt]').forEach((el) => {
      if (el.dataset.ruAlt == null) el.dataset.ruAlt = el.getAttribute('alt') || '';
      const kk = I18N.kk[el.dataset.i18nAlt];
      el.setAttribute('alt', lang === 'kk' && kk ? kk : el.dataset.ruAlt);
    });
    document.title = lang === 'kk' ? 'Neo Motors: Қытайдан электромобильдер мен гибридтер, Астана' : 'Neo Motors: электромобили и гибриды из Китая в Астане';
  };
  $$('.lang__btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.lang === lang) return;
    lang = b.dataset.lang;
    try { localStorage.setItem('nm:lang', lang); } catch (e) {}
    applyLang();
    renderChips(); renderBrands(); renderCars(false); renderStock(); renderTerms(); calc(false); updateWa(); evCalc(); studioSync();
    if (modalCar) fillModal(modalCar, true);
    syncCmp(); fillPickBodies();
  }));

  /* ---------- Шапка, меню, плавная прокрутка ---------- */
  const header = $('#header');
  const nav = $('#nav');
  const burger = $('#burger');
  const onScrollHeader = () => header.classList.toggle('is-solid', window.scrollY > 10);
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger.addEventListener('click', () => { setMenu(!nav.classList.contains('is-open')); if (typeof updateBar === 'function') updateBar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  let scrollAnim = 0;
  const smoothScrollTo = (y) => {
    cancelAnimationFrame(scrollAnim);
    const from = window.scrollY;
    const dist = y - from;
    if (reduced || Math.abs(dist) < 4) { window.scrollTo(0, y); return; }
    const dur = Math.min(1600, Math.max(900, Math.abs(dist) * 0.45));
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, from + dist * ease(p));
      if (p < 1) scrollAnim = requestAnimationFrame(step);
    };
    scrollAnim = requestAnimationFrame(step);
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, () => cancelAnimationFrame(scrollAnim), { passive: true }));
  const goTo = (id) => {
    const el = id === 'top' ? null : document.getElementById(id);
    const y = el ? el.getBoundingClientRect().top + window.scrollY - header.offsetHeight + 1 : 0;
    smoothScrollTo(Math.max(0, y));
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('wa-link')) return;
    const id = a.getAttribute('href').slice(1);
    if (!id || (id !== 'top' && !document.getElementById(id))) return;
    e.preventDefault();
    setMenu(false);
    goTo(id);
  });

  /* ---------- Появление при прокрутке ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.classList.add('is-in');
      // после появления снимаем класс, чтобы у блока работали свои ховеры и нажатия
      if (el.classList.contains('reveal')) setTimeout(() => el.classList.remove('reveal', 'is-in'), 1000);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  const watch = (el) => (io ? io.observe(el) : el.classList.add('is-in'));
  $$('.reveal').forEach(watch);

  /* ---------- Цифры салона: числа с data-count досчитываются при появлении ---------- */
  const factsEl = $('#facts');
  if (factsEl) {
    const nums = $$('.fact__num[data-count]', factsEl);
    const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (el, v) => { el.textContent = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (el.hasAttribute('data-plus') ? '+' : '') + (el.dataset.suffix || ''); };
    const runFacts = () => {
      factsEl.classList.add('is-in');
      if (lessMotion) return;
      const t0 = performance.now(), dur = 1600;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        nums.forEach((el) => show(el, Math.max(+el.dataset.count * e, el.dataset.count < 10 ? 1 : 0)));
        if (k < 1) requestAnimationFrame(step);
      };
      nums.forEach((el) => show(el, el.dataset.count < 10 ? 1 : 0));
      requestAnimationFrame(step);
    };
    if (io) new IntersectionObserver((en, obs) => { if (en[0].isIntersecting) { obs.disconnect(); runFacts(); } }, { threshold: 0.35 }).observe(factsEl);
    else factsEl.classList.add('is-in');
  }

  /* ---------- Вручение: бант завязывается, когда машина видна ---------- */
  const giftStage = $('#giftStage');
  if (giftStage) {
    if (io) new IntersectionObserver((en, obs) => { if (en[0].isIntersecting) { obs.disconnect(); giftStage.classList.add('is-tied'); } }, { threshold: 0.45 }).observe(giftStage);
    else giftStage.classList.add('is-tied');
  }

  /* ---------- Таблица: разбор CSV ---------- */
  const colKey = (h) => {
    const s = String(h || '').trim().toLowerCase().replace(/ё/g, 'е');
    if (/^марк/.test(s)) return 'марка';
    if (/^модел/.test(s)) return 'модель';
    if (/^год/.test(s)) return 'год';
    if (/^пробег/.test(s)) return 'пробег';
    if (/^(стар|прежн|было)/.test(s)) return 'старая_цена';
    if (/^цен/.test(s)) return 'цена';
    if (/^кузов/.test(s)) return 'кузов';
    if (/^двиг/.test(s)) return 'двигатель';
    if (/^(короб|кпп)/.test(s)) return 'коробка';
    if (/^привод/.test(s)) return 'привод';
    if (/^запас/.test(s)) return 'запас';
    if (/^общ/.test(s)) return 'общий';
    if (/^батар/.test(s)) return 'батарея';
    if (/^разгон/.test(s)) return 'разгон';
    if (/^цвет/.test(s)) return 'цвет';
    if (/^фото/.test(s)) return 'фото';
    if (/^статус/.test(s)) return 'статус';
    if (/^показ/.test(s)) return 'показывать';
    return s;
  };
  const parseCSV = (text) => {
    const rows = [];
    let row = [], cell = '', q = false;
    text = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const clean = rows.filter((r) => r.some((x) => x.trim() !== ''));
    if (clean.length < 2) return [];
    const head = clean[0].map(colKey);
    return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  };
  const isShown = (v) => !/^(false|нет|жоқ|no|0)$/i.test(String(v || '').trim());
  const toNum = (v) => { const n = digits(String(v || '').replace(/[.,]\d{1,2}$/, '')); return n ? Number(n) : null; };
  // Дробные числа («5,4» или «42.8»). Чужой формат (например дату «05.04.2026») и невозможные значения не показываем
  const toDec = (v, min, max) => {
    const m = /^(\d+(?:[.,]\d+)?)[^\d]*$/.exec(String(v || '').trim());
    const n = m ? parseFloat(m[1].replace(',', '.')) : 0;
    return n >= min && n <= max ? n : 0;
  };
  const inKm = (v) => { const n = toNum(v) || 0; return n >= 20 && n <= 3000 ? n : 0; };
  const bodyKey = (v) => {
    const s = String(v || '').toLowerCase();
    if (/седан|лифтбек/.test(s)) return 'sedan';
    if (/хэтч|хетч|универсал/.test(s)) return 'hatch';
    if (/мини|микро|вэн|вен/.test(s)) return 'van';
    return 'suv';
  };
  const COLORS = { бел: '#e6eaef', чёр: '#2a2f36', чер: '#2a2f36', сер: '#7f8994', сереб: '#bcc5cf', син: '#2f6fc4', голуб: '#62a6e6', красн: '#c8353a', бордов: '#7c2230', коричн: '#6b4a36', беж: '#c9b28e', зел: '#2f7a55', жёлт: '#e0b52e', желт: '#e0b52e', оранж: '#e07a2e' };
  const colorHex = (v) => {
    const s = String(v || '').toLowerCase();
    const k = Object.keys(COLORS).sort((a, b) => b.length - a.length).find((c) => s.startsWith(c));
    return k ? COLORS[k] : '#9aa6b4';
  };
  // Фото: ссылка «Поделиться» Google Диска → уменьшенная картинка; либо прямая ссылка / img/…
  const photoSrc = (v, w = 800) => {
    const s = String(v || '').trim().split(/\s+/)[0] || '';
    const m = /^https?:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{20,})/.exec(s);
    if (m) return `https://lh3.googleusercontent.com/d/${m[1]}=w${w}`;
    return /^https?:\/\/|^img\//.test(s) ? s : '';
  };
  // Фото с Диска грузим без адреса сайта (referrerpolicy): по нему Google ограничивает частые запросы.
  // Если Google всё же на секунду отказал, пробуем ещё два раза (через 0,8 и 2 с),
  // и только потом показываем рисунок машины (обычная картинка) или убираем размытый фон (gal__bg).
  window.raImgErr = (img) => {
    const n = +(img.dataset.retry || 0);
    const m = /^(https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+)=[ws](\d+)$/.exec(img.getAttribute('src') || '');
    if (m && n < 2) {
      img.dataset.retry = n + 1;
      // другой вид той же ссылки (=s вместо =w), чтобы браузер не взял неудачный ответ из памяти
      setTimeout(() => { img.src = `${m[1]}=${n ? 'w' : 's'}${+m[2] - n - 1}`; }, n ? 2000 : 800);
      return;
    }
    const pic = img.closest('.car__pic');
    img.remove();
    if (pic && !pic.querySelector('img')) { pic.closest('.car')?.classList.add('car--type'); pic.remove(); }
  };
  // В ячейке «Фото» может быть несколько ссылок — через пробел, запятую или с новой строки
  const photoList = (v, w) => String(v || '').split(/[\s,;]+/).map((x) => photoSrc(x, w)).filter(Boolean);
  // Адрес машины для ссылки: «toyota-camry-2021». Латиница и цифры, остальное — дефисы.
  const TR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sh',ы:'y',э:'e',ю:'yu',я:'ya',ә:'a',ғ:'g',қ:'k',ң:'n',ө:'o',ұ:'u',ү:'u',һ:'h',і:'i' };
  const slugify = (v) => String(v || '').toLowerCase().replace(/[а-яёәғқңөұүһі]/g, (ch) => TR[ch] || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const normalize = (rows) => rows
    .filter((r) => isShown(r['показывать']) && (r['марка'] || r['модель']) && toNum(r['цена']))
    .map((r, i) => {
      const st = String(r['статус'] || '').toLowerCase();
      return {
        id: 'c' + i,
        name: [r['марка'], r['модель']].filter(Boolean).join(' '),
        year: toNum(r['год']) || 0,
        km: toNum(r['пробег']) || 0,
        price: toNum(r['цена']),
        oldPrice: toNum(r['старая_цена']) || 0,
        body: bodyKey(r['кузов']),
        engine: r['двигатель'] || '', gear: r['коробка'] || '', drive: r['привод'] || '', color: r['цвет'] || '',
        hex: colorHex(r['цвет']),
        range: inKm(r['запас']), cycle: /wltp/i.test(r['запас'] || '') ? 'WLTP' : 'CLTC', total: inKm(r['общий']),
        battery: toDec(r['батарея'], 5, 300), accel: toDec(r['разгон'], 1, 30),
        brand: (r['марка'] || '').trim(),
        photos: photoList(r['фото'], 800), photosBig: photoList(r['фото'], 1600),
        status: /прод|сатыл/.test(st) ? 'sold' : /брон/.test(st) ? 'hold' : /заказ|тапсырыс/.test(st) ? 'order' : 'ok',
        ev: /электр|гибрид|ev\b|phev|erev|hybrid/i.test(r['двигатель'] || ''),
        pure: /электр|ev\b/i.test(r['двигатель'] || '') && !/гибрид|phev|erev|hybrid/i.test(r['двигатель'] || ''),
        order: i
      };
    });

  let cars = [];
  const load = (text) => {
    if (/^\s*</.test(text || '')) return false; // вместо таблицы пришла страница (ошибка Google)
    const list = normalize(parseCSV(text));
    if (!list.length) return false; // пустую или сломанную таблицу не принимаем
    // у одинаковых машин адрес различается пробегом: …-2021-68000
    const seen = {};
    list.forEach((c) => {
      let sl = slugify(`${c.name} ${c.year}`) || c.id;
      if (seen[sl]) sl += '-' + c.km;
      while (seen[sl]) sl += 'x';
      seen[sl] = 1;
      c.slug = sl;
    });
    cars = list;
    return true;
  };
  let cached = null;
  try { cached = localStorage.getItem('nm:cars'); } catch (e) {}
  // Первый визит: таблица ещё не скачана — показываем заготовки карточек, а не чужие условные машины.
  // Запасной список из data.js — только если Google так и не ответил.
  const hasSheet = !!(CFG.sheets && CFG.sheets.cars);
  let loading = false;
  if (!(hasSheet && cached && load(cached))) {
    if (hasSheet) loading = true;
    else load((window.RA_FALLBACK || {}).cars);
  }

  /* ---------- Силуэт машины ---------- */
  // Рисунки машин лежат в index.html (<symbol id="car-…">), их собирает neomotors-tools/cars_gen.py
  const BODIES = ['sedan', 'suv', 'hatch', 'van'];

  /* ---------- Кредит: платёж ---------- */
  const credit = Object.assign({ rate: 24, months: [12, 24, 36, 48, 60, 72, 84], defaultMonths: 60 }, CFG.credit || {});
  const monthly = (sum, months) => {
    if (sum <= 0) return 0;
    const r = credit.rate / 100 / 12;
    return r ? (sum * r) / (1 - Math.pow(1 + r, -months)) : sum / months;
  };

  // «≈ … / мес» в карточках: взнос 20% (как в калькуляторе по умолчанию), срок по умолчанию
  const DOWN = (credit.down ?? 20) / 100;
  const cardPay = (price) => monthly(price * (1 - DOWN), credit.defaultMonths);

  const HEART = '<svg class="icon heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>';

  /* ---------- Каталог ---------- */
  const carsEl = $('#cars');
  const moreBtn = $('#more');
  const PAGE = matchMedia('(max-width: 40rem)').matches ? 6 : 8; // сколько машин показывать за раз
  const onSale = (c) => c.status !== 'sold';                     // проданные на сайте не показываем
  let fBody = 'all', fPrice = 'any', sortBy = 'new', shown = PAGE, fBrand = 'all', query = '', favOnly = false, evOnly = false;
  // список сравнения (до 3 машин) тоже хранится в браузере
  let cmp = [];
  try { cmp = JSON.parse(localStorage.getItem('nm:cmp') || '[]').slice(0, 3); } catch (e) {}
  // избранное хранится только в этом браузере
  let favs = new Set();
  try { favs = new Set(JSON.parse(localStorage.getItem('nm:favs') || '[]')); } catch (e) {}
  const saveFavs = () => { try { localStorage.setItem('nm:favs', JSON.stringify([...favs])); } catch (e) {} };
  // русские названия марок → латиница, чтобы «тойота» находила Toyota
  const ALIAS = { 'тойот': 'toyota', 'хенд': 'hyundai', 'хунд': 'hyundai', 'хёнд': 'hyundai', 'хюнд': 'hyundai', 'киа': 'kia', 'лексус': 'lexus', 'шевр': 'chevrolet', 'чанган': 'changan', 'бид': 'byd', 'бюд': 'byd', 'мерс': 'mercedes', 'бмв': 'bmw', 'ауди': 'audi', 'фольц': 'volkswagen', 'фольксваг': 'volkswagen', 'нисс': 'nissan', 'нис': 'nissan', 'мазд': 'mazda', 'хавал': 'haval', 'джил': 'geely', 'чери': 'chery', 'шкод': 'skoda', 'рено': 'renault', 'лада': 'lada', 'субар': 'subaru', 'митсуб': 'mitsubishi', 'мицуб': 'mitsubishi', 'хонд': 'honda', 'камри': 'camry', 'прадо': 'prado', 'крузер': 'cruiser', 'крузак': 'cruiser', 'зикр': 'zeekr', 'ли авто': 'li', 'дипал': 'deepal', 'дипл': 'deepal', 'циюан': 'qiyuan', 'цию': 'qiyuan', 'киюан': 'qiyuan', 'кию': 'qiyuan', 'юни': 'uni', 'лисян': 'li', 'лисиан': 'li', 'ликсян': 'li', 'lixiang': 'li', 'ли': 'li', 'денз': 'denza', 'тесл': 'tesla', 'хунчи': 'hongqi', 'хунци': 'hongqi', 'хончи': 'hongqi', 'хонци': 'hongqi', 'мега': 'mega' };
  const queryWords = (q) => String(q || '').toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean)
    .map((w) => { const k = Object.keys(ALIAS).sort((a, b) => b.length - a.length).find((a) => w.startsWith(a)); return k ? ALIAS[k] : w; });
  const PRICE = { any: () => true, p1: (p) => p <= 18e6, p2: (p) => p > 18e6 && p <= 25e6, p3: (p) => p > 25e6 };

  // маленькие иконки кузова для плиток (машина смотрит влево)
  // плитка «Кузов»: серебристая машина, поверх неё такая же синяя (видна у выбранной) и свет фар
  // сколько машин даст каждая плитка с учётом остальных фильтров
  const matchOthers = (c, skip) => onSale(c) && (skip === 'body' || fBody === 'all' || c.body === fBody) && PRICE[fPrice](c.price)
    && (fBrand === 'all' || c.brand === fBrand) && (!favOnly || favs.has(c.slug)) && (!evOnly || c.pure)
    && queryWords(query).every((w) => `${c.name} ${c.year}`.toLowerCase().includes(w));
  const filtersOn = () => fBody !== 'all' || fPrice !== 'any' || fBrand !== 'all' || !!query.trim() || favOnly || evOnly;
  const PRICES = ['any', 'p1', 'p2', 'p3'];
  const seg = $('#priceChips');
  const placeThumb = (instant) => {
    const th = $('.seg__thumb', seg); if (!th) return;
    const cols = parseInt(getComputedStyle(seg).getPropertyValue('--cols'), 10) || 4;
    const i = Math.max(0, PRICES.indexOf(fPrice));
    if (instant) th.classList.add('no-anim');
    seg.style.setProperty('--c', i % cols);
    seg.style.setProperty('--r', Math.floor(i / cols));
    if (instant) { void th.offsetWidth; th.classList.remove('no-anim'); }
  };
  const updateCounts = () => { // числа на плитках кузова и кнопка «Сбросить»
    const base = cars.filter((c) => matchOthers(c, 'body'));
    $$('.tile', $('#bodyChips')).forEach((tl) => {
      const b = tl.dataset.body, n = b === 'all' ? base.length : base.filter((c) => c.body === b).length;
      const num = $('.tile__n', tl);
      num.textContent = loading ? '' : n; // пока каталог грузится — без чисел
      if (loading) num.removeAttribute('aria-label'); else num.setAttribute('aria-label', t().found(n));
      tl.classList.toggle('is-zero', !loading && !n);
    });
    $('#resetBtn').hidden = !filtersOn();
    const n = (fBody !== 'all') + (fPrice !== 'any') + (fBrand !== 'all');
    $('#filtersN').textContent = n; $('#filtersN').hidden = !n;
  };
  const renderChips = () => {
    const d = t();
    // пока каталог грузится, показываем все виды кузова
    const bodies = BODIES.filter((b) => loading || cars.some((c) => onSale(c) && c.body === b));
    if (fBody !== 'all' && !bodies.includes(fBody)) fBody = 'all';
    const tiles = ['all', ...bodies];
    const bodyEl = $('#bodyChips');
    bodyEl.style.setProperty('--n', tiles.length);
    bodyEl.innerHTML = tiles.map((b) => `<button type="button" class="tile" data-body="${b}" aria-pressed="${b === fBody}">
        <span class="tile__name">${esc(d[b])}</span><span class="tile__n"></span></button>`).join('');
    seg.innerHTML = '<span class="seg__thumb" aria-hidden="true"></span>' + PRICES.map((k) =>
      `<button type="button" class="seg__btn" data-price="${k}" aria-pressed="${k === fPrice}">${esc(d[k === 'any' ? 'anyPrice' : k])}</button>`).join('');
    placeThumb(true);
    updateCounts();
  };
  $('#bodyChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-body]'); if (!b || b.dataset.body === fBody) return;
    fBody = b.dataset.body; shown = PAGE;
    $$('.tile', $('#bodyChips')).forEach((tl) => tl.setAttribute('aria-pressed', String(tl === b)));
    updateCounts(); renderCars(true);
  });
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-price]'); if (!b || b.dataset.price === fPrice) return;
    fPrice = b.dataset.price; shown = PAGE;
    $$('.seg__btn', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    placeThumb(false);
    updateCounts(); renderCars(true);
  });
  // на телефоне марка, сортировка, кузов и цена спрятаны под кнопку
  const sheet = $('#sheet'), sheetBox = $('#sheetBox'), filtersBtn = $('#filtersBtn');
  const setSheet = (open) => {
    if (open === sheet.classList.contains('is-open')) return;
    sheet.classList.toggle('is-open', open);
    filtersBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
    if (open) {
      sheetBox.setAttribute('role', 'dialog'); sheetBox.setAttribute('aria-modal', 'true'); sheetBox.setAttribute('aria-labelledby', 'sheetT');
      $('#sheetX').focus({ preventScroll: true });
    } else {
      ['role', 'aria-modal', 'aria-labelledby'].forEach((a) => sheetBox.removeAttribute(a));
      filtersBtn.focus({ preventScroll: true });
    }
  };
  filtersBtn.addEventListener('click', () => setSheet(true));
  ['#sheetX', '#sheetBack', '#sheetGo'].forEach((x) => $(x).addEventListener('click', () => setSheet(false)));
  $('#sheetReset').addEventListener('click', () => resetFilters());
  $('#sheetGo').addEventListener('click', () => {
    const top = $('.results').getBoundingClientRect().top;
    if (top < header.offsetHeight || top > innerHeight * 0.6) smoothScrollTo(top + window.scrollY - header.offsetHeight);
  });
  sheet.addEventListener('keydown', (e) => {
    if (!sheet.classList.contains('is-open')) return;
    if (e.key === 'Escape') { setSheet(false); return; }
    if (e.key !== 'Tab') return;
    const f = $$('button, select', sheetBox).filter((x) => !x.hidden), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  matchMedia('(max-width: 40rem)').addEventListener('change', () => setSheet(false));
  matchMedia('(max-width: 760px)').addEventListener('change', () => placeThumb(true));
  $('#resetBtn').addEventListener('click', () => resetFilters());
  $('#sort').addEventListener('change', (e) => { sortBy = e.target.value; renderCars(true); });
  const renderBrands = () => {
    const counts = {};
    cars.forEach((c) => { if (c.brand && onSale(c)) counts[c.brand] = (counts[c.brand] || 0) + 1; });
    const list = Object.keys(counts).sort((a, b) => a.localeCompare(b));
    if (fBrand !== 'all' && !list.includes(fBrand)) fBrand = 'all';
    $('#brand').innerHTML = `<option value="all">${esc(t().allBrands)}</option>` +
      list.map((b) => `<option value="${esc(b)}"${b === fBrand ? ' selected' : ''}>${esc(b)} (${counts[b]})</option>`).join('');
  };
  $('#brand').addEventListener('change', (e) => { fBrand = e.target.value; shown = PAGE; updateCounts(); renderCars(true); });
  let qTimer = 0;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { query = e.target.value; shown = PAGE; updateCounts(); renderCars(true); }, 160);
  });
  const favBtn = $('#favOnly');
  const renderFavBtn = () => {
    $('#favCount').textContent = favs.size;
    favBtn.hidden = !favs.size && !favOnly;
    favBtn.setAttribute('aria-pressed', String(favOnly));
  };
  favBtn.addEventListener('click', () => { favOnly = !favOnly; shown = PAGE; renderFavBtn(); updateCounts(); renderCars(true); });
  // «Электро и гибриды»: в двигателе написано электро / гибрид
  const evBtn = $('#evOnly');
  evBtn.addEventListener('click', () => { evOnly = !evOnly; evBtn.setAttribute('aria-pressed', String(evOnly)); shown = PAGE; updateCounts(); renderCars(true); });
  const toggleFav = (c, btn) => {
    if (favs.has(c.slug)) favs.delete(c.slug); else favs.add(c.slug);
    saveFavs();
    const on = favs.has(c.slug);
    $$(`.car[data-id="${c.id}"] .car__fav`, carsEl).forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (btn) { btn.classList.remove('is-pop'); void btn.offsetWidth; if (on) btn.classList.add('is-pop'); }
    if (modalCar === c) fillFav(c);
    renderFavBtn();
    if (favOnly) { updateCounts(); if (!on) renderCars(false); }
  };
  const resetFilters = () => {
    fBody = 'all'; fPrice = 'any'; fBrand = 'all'; query = ''; favOnly = false; evOnly = false; shown = PAGE;
    evBtn.setAttribute('aria-pressed', 'false');
    $('#q').value = ''; $('#brand').value = 'all';
    renderChips(); renderFavBtn(); renderCars(true);
  };
  moreBtn.addEventListener('click', () => { shown += PAGE; renderCars(true, true); });

  const filtered = () => {
    const words = queryWords(query);
    const list = cars.filter((c) => onSale(c) && (fBody === 'all' || c.body === fBody) && PRICE[fPrice](c.price)
      && (fBrand === 'all' || c.brand === fBrand)
      && (!favOnly || favs.has(c.slug)) && (!evOnly || c.pure)
      && words.every((w) => `${c.name} ${c.year}`.toLowerCase().includes(w)));
    const cmp = { new: (a, b) => b.year - a.year || a.km - b.km, cheap: (a, b) => a.price - b.price, dear: (a, b) => b.price - a.price }[sortBy];
    return list.sort(cmp);
  };
  const isDrop = (c) => c.oldPrice > c.price;
  const CMP_IC = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13m0 0-3.5-3.5M17 8l-3.5 3.5M20 16H7m0 0 3.5-3.5M7 16l3.5 3.5"/></svg>';
  const carMeta = (c) => [c.year, c.km ? c.km.toLocaleString('ru-RU') + '\u00a0' + t().km : t().isNew.toLowerCase(), word(c.engine), t().bodyOne[c.body] ? t().bodyOne[c.body].toLowerCase() : ''].filter(Boolean).join(', ');
  const tag = (c) => {
    const d = t();
    if (c.status === 'sold') return `<span class="car__tag car__tag--sold">${d.sold}</span>`;
    if (c.status === 'hold') return `<span class="car__tag car__tag--hold">${d.hold}</span>`;
    if (c.status === 'order') return `<span class="car__tag car__tag--order">${d.order}</span>`;
    return `<span class="car__tag car__tag--in">${d.inStock}</span>`;
  };
  const EV_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  const evWord = (c) => (c.ev ? (/гибрид|phev|erev|hybrid/i.test(c.engine) ? t().hybrid : t().electro) : '');
  const imgHTML = (src, c, eager) => `<img src="${esc(src)}" alt="${esc(c.name)}" ${eager ? '' : 'loading="lazy"'} referrerpolicy="no-referrer" width="800" height="500" onerror="raImgErr(this)">`;
  // без фото карточка набрана текстом: цвет кузова — плашкой рядом с названием цвета
  const kmTxt = (n) => `<b>${n.toLocaleString('ru-RU')} ${esc(t().km)}</b>`;
  const dec = (n) => String(n).replace('.', ',');
  const rangeTxt = (c) => (c.range ? `${c.range.toLocaleString('ru-RU')} ${t().km} (${c.cycle})` : '');
  const totalTxt = (c) => (c.total ? `${c.total.toLocaleString('ru-RU')} ${t().km}` : '');
  const batTxt = (c) => (c.battery ? `${dec(c.battery)} ${t().kwh}` : '');
  const accTxt = (c) => (c.accel ? `${dec(c.accel)} ${t().sec}` : '');
  const carColor = (c) => (c.color ? `<span class="car__color"><i style="--car:${esc(c.hex)}"></i>${esc(word(c.color))}</span>` : '');


  const skelHTML = (n) => Array.from({ length: n }, (_, i) => `
      <div class="car car--skel car--type" aria-hidden="true" style="--i:${i}">
        <div class="car__body"><span class="skel skel--name"></span><span class="skel skel--meta"></span><span class="skel skel--price"></span><span class="skel skel--month"></span></div>
      </div>`).join('');
  const renderCars = (animate, keepOld) => {
    const d = t();
    carsEl.setAttribute('aria-busy', String(loading));
    if (loading) {
      $('#found').textContent = d.loading;
      const was = carsEl.querySelector('.car--skel');
      if (!was) carsEl.innerHTML = skelHTML(PAGE);
      if (!animate || was) $$('.car', carsEl).forEach((el) => el.classList.add('is-in'));
      else requestAnimationFrame(() => requestAnimationFrame(() => $$('.car', carsEl).forEach((el) => el.classList.add('is-in'))));
      moreBtn.hidden = true;
      return;
    }
    const list = filtered();
    $('#found').textContent = d.found(list.length);
    $('#sheetGo').textContent = d.showN(list.length);
    const page = list.slice(0, shown);
    const before = keepOld ? carsEl.children.length : 0;
    carsEl.innerHTML = page.length ? page.map((c) => `
      <article class="car${c.status === 'sold' ? ' car--sold' : ''}${c.photos.length ? '' : ' car--type'}${animate ? '' : ' is-in'}" data-id="${c.id}">
        ${c.photos.length ? `<div class="car__pic">${imgHTML(c.photos[0], c)}${c.photos.length > 1 ? `<span class="car__count">${esc(d.photoN(c.photos.length))}</span>` : ''}</div>` : ''}
        <div class="car__body">
          <p class="car__state">${tag(c)}${c.ev ? `<span class="car__ev">${esc(evWord(c))}</span>` : ''}${isDrop(c) ? `<span class="car__drop">${esc(d.drop)}</span>` : ''}</p>
          <h3 class="car__name">${esc(c.name)}</h3>
          <p class="car__meta">${esc(carMeta(c))}</p>
          ${c.range ? `<p class="car__range">${c.total ? d.rangeHyb(kmTxt(c.range), kmTxt(c.total)) : d.rangeEv(kmTxt(c.range))}</p>` : ''}
          ${carColor(c)}
          <p class="car__price">${fmt(c.price)}${isDrop(c) ? ` <s class="car__old">${fmt(c.oldPrice)}</s>` : ''}</p>
          ${c.status === 'sold' ? '' : `<p class="car__month">${d.perMonth(fmt(cardPay(c.price)))}</p>`}
        </div>
        ${c.status === 'sold' ? '' : `<button type="button" class="car__open" aria-label="${esc(c.name + ', ' + c.year + ', ' + fmt(c.price))}"></button>
        <button type="button" class="car__fav" aria-pressed="${favs.has(c.slug)}" aria-label="${esc(d.favAdd + ': ' + c.name)}">${HEART}</button>
        <button type="button" class="car__cmp" aria-pressed="${cmp.includes(c.slug)}" aria-label="${esc(d.cmpAdd + ': ' + c.name)}" title="${esc(d.cmpAdd)}">${CMP_IC}</button>`}
      </article>`).join('') : `<div class="cars__empty"><p>${esc(favOnly && !favs.size ? d.favEmpty : d.empty)}</p><div class="cars__empty-btns"><button type="button" class="btn btn--accent btn--small" data-pick>${esc(d.pickBtn)}</button><button type="button" class="btn btn--ghost btn--small" data-reset>${esc(d.reset)}</button></div></div>`;
    moreBtn.hidden = list.length <= shown;
    if (animate) {
      $$('.car', carsEl).forEach((el, i) => {
        if (i < before) { el.classList.add('is-in'); return; }
        const delay = Math.min(i - before, 8) * 50;
        el.style.transitionDelay = delay + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
        setTimeout(() => { el.style.transitionDelay = ''; }, 600 + delay);
      });
    }
  };
  /* ---------- Первый экран: машины списком, как на доске объявлений ---------- */
  const stockEl = $('#heroList');
  const renderStock = () => {
    if (!stockEl || loading) return;
    const d = t();
    const live = cars.filter((c) => c.status !== 'sold');
    const pick = [...live.filter((c) => c.status === 'ok'), ...live.filter((c) => c.status !== 'ok')].slice(0, 6);
    stockEl.innerHTML = pick.map((c) => `<li><button type="button" class="stock__row" data-id="${c.id}">
        <span class="stock__name">${esc(c.name)}</span>
        <span class="stock__meta">${esc([c.year, evWord(c).toLowerCase() || word(c.engine)].filter(Boolean).join(', '))}</span>
        <span class="stock__price">${fmt(c.price)}</span>${tag(c)}</button></li>`).join('');
    const n = live.filter((c) => c.status === 'ok').length;
    $('#stockN').textContent = d.stockN(n, live.length);
  };
  if (stockEl) stockEl.addEventListener('click', (e) => {
    const row = e.target.closest('.stock__row[data-id]');
    const c = row && cars.find((x) => x.id === row.dataset.id);
    if (c) openModal(c, row);
  });
  const navFind = $('#navFind');
  if (navFind) {
    const send = () => {
      const v = $('#navQ').value.trim();
      $('#q').value = v; query = v; shown = PAGE;
      updateCounts(); renderCars(true);
    };
    navFind.addEventListener('submit', (e) => { e.preventDefault(); send(); setMenu(false); goTo('catalog'); $('#navQ').blur(); });
    $('#navQ').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(send, 220); });
  }

  // первое появление карточек — когда каталог доедет до экрана
  renderChips();
  renderCars(false);
  renderStock();
  $$('.car', carsEl).forEach((el) => el.classList.remove('is-in'));
  if (io) {
    const cio = new IntersectionObserver((en) => {
      if (!en.some((e) => e.isIntersecting)) return;
      cio.disconnect();
      $$('.car', carsEl).forEach((el, i) => {
        el.style.transitionDelay = Math.min(i, 8) * 60 + 'ms';
        el.classList.add('is-in');
        setTimeout(() => { el.style.transitionDelay = ''; }, 1200);
      });
    }, { threshold: 0.05 });
    cio.observe(carsEl);
  } else $$('.car', carsEl).forEach((el) => el.classList.add('is-in'));

  carsEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-reset]')) { resetFilters(); return; }
    if (e.target.closest('[data-pick]')) { goToPick(); return; }
    const card = e.target.closest('.car');
    const c = card && cars.find((x) => x.id === card.dataset.id);
    if (!c) return;
    const fav = e.target.closest('.car__fav');
    if (fav) { toggleFav(c, fav); return; }
    if (e.target.closest('.car__cmp')) { toggleCmp(c); return; }
    if (e.target.closest('.car__open')) openModal(c, e.target.closest('.car__open'));
  });

  /* ---------- Свежие данные из Google Таблицы ---------- */
  if (CFG.sheets && CFG.sheets.cars) {
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 9000);
    const show = () => {
      loading = false;
      renderChips(); renderBrands(); renderCars(true); renderStock();
      syncCmp();
      if (modal.hidden) { openFromUrl(); return; }
      // окно машины открыто со старыми данными — подставляем свежие (фото, цену…)
      const fresh = modalCar && cars.find((x) => x.slug === modalCar.slug);
      if (fresh) {
        const samePhotos = fresh.photosBig.join() === modalCar.photosBig.join();
        modalCar = fresh;
        fillModal(fresh, samePhotos);
        if (!samePhotos) { resetTrack(); updateArrows(); }
      }
    };
    fetch(CFG.sheets.cars, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((text) => {
        if (text === cached) return;
        if (!load(text)) throw new Error('bad sheet');
        try { localStorage.setItem('nm:cars', text); } catch (e) {}
        show();
      })
      .catch(() => {
        // нет сети или таблица недоступна: если показывать нечего — берём запасной список
        if (loading) { load((window.RA_FALLBACK || {}).cars); show(); }
      })
      .finally(() => clearTimeout(timer));
  }

  /* ---------- Окно машины ---------- */
  const modal = $('#modal');
  let modalCar = null, lastFocus = null, closeTimer = 0;
  const track = $('#galTrack'), dotsEl = $('#galDots'), mPic = $('#mPic');
  let slideCount = 0, slideNow = 0, settleTimer = 0;
  let galTarget = null, touching = false; // куда едет лента после стрелок; держит ли человек палец на фото
  // Бесконечная листалка: по краям стоят копии кадров (до трёх с каждой стороны). Долистали до копии —
  // незаметно перескакиваем на настоящий кадр, и можно листать по кругу в обе стороны.
  // Запас в несколько копий нужен для быстрых свайпов на телефоне: с одной копией лента упиралась в край.
  const looped = () => slideCount > 1;
  const off = () => (looped() ? Math.min(slideCount, 3) : 0);
  const galW = () => track.getBoundingClientRect().width || 1; // точная ширина кадра (clientWidth округляет)
  const cloneOf = (html) => html.replace('<div class="gal__slide', '<div aria-hidden="true" class="is-clone gal__slide');
  const fillGallery = (c) => {
    const d = t();
    const slides = c.photosBig.map((src, i) => `<div class="gal__slide gal__slide--photo"><img class="gal__bg" src="${esc(src)}" alt="" aria-hidden="true" referrerpolicy="no-referrer" ${i ? 'loading="lazy"' : ''} onerror="raImgErr(this)">${imgHTML(src, c, i === 0)}</div>`);
    mPic.hidden = !slides.length;
    modal.classList.toggle('modal--type', !slides.length);
    slideCount = slides.length; slideNow = 0;
    const k = off();
    track.innerHTML = (k ? [...slides.slice(-k).map(cloneOf), ...slides, ...slides.slice(0, k).map(cloneOf)] : slides).join('');
    resetTrack();
    dotsEl.innerHTML = slideCount > 1 ? slides.map((_, i) => `<span${i ? '' : ' class="is-on"'}></span>`).join('') : '';
    $('#galPrev').hidden = $('#galNext').hidden = slideCount < 2;
    $('#galTag').innerHTML = tag(c);
    $('#galFull').hidden = !c.photosBig.length;
    updateArrows();
    fitPic();
  };
  // На телефоне рамка фото принимает форму первого фото (от 4:5 до 16:9), чтобы фото было видно целиком
  const fitPic = () => {
    mPic.style.removeProperty('--ar');
    const img = $('.gal__slide--photo:not(.is-clone) img:not(.gal__bg)', track);
    if (!img) return;
    const set = () => {
      if (!img.naturalWidth || !img.isConnected) return;
      const r = Math.min(16 / 9, Math.max(4 / 5, img.naturalWidth / img.naturalHeight));
      mPic.style.setProperty('--ar', r.toFixed(3));
    };
    if (img.complete) set(); else img.addEventListener('load', set, { once: true });
  };
  // В начало листалки. Пока окно скрыто, браузер не даёт её прокрутить и оставляет старое место,
  // поэтому зовём это и после показа окна. Привязку к кадрам на миг выключаем, чтобы она не вернула прежний кадр.
  const resetTrack = () => {
    track.style.scrollSnapType = 'none';
    track.scrollLeft = off() * galW();
    slideNow = 0; galTarget = null;
    requestAnimationFrame(() => { track.style.scrollSnapType = ''; });
  };
  const updateArrows = () => {
    $('#galPrev').disabled = !looped() && slideNow <= 0;
    $('#galNext').disabled = !looped() && slideNow >= slideCount - 1;
    $$('span', dotsEl).forEach((dot, i) => dot.classList.toggle('is-on', i === slideNow));
  };
  // Перескок с копии на настоящий кадр (картинка та же, глазу не видно). Сдвигаем ровно на длину ленты.
  const jump = (dir) => {
    track.style.scrollSnapType = 'none';
    track.scrollLeft += dir * slideCount * galW();
    requestAnimationFrame(() => { track.style.scrollSnapType = ''; });
  };
  // Стрелки считают от места, куда лента уже едет (galTarget), а не от округлённого текущего кадра:
  // иначе при быстрых нажатиях лента разворачивалась и пролистывала все фото назад.
  const goStep = (dir) => {
    const w = galW(), k = off();
    let pos = galTarget ?? Math.round(track.scrollLeft / w);
    if (looped()) {
      // стоим (или едем) на копию и жмём дальше к краю — сначала переносимся на настоящий кадр
      if ((pos < k && dir < 0) || (pos >= k + slideCount && dir > 0)) {
        const d = pos < k ? 1 : -1;
        jump(d); pos += d * slideCount;
      }
      pos = Math.max(0, Math.min(slideCount + 2 * k - 1, pos + dir));
    } else pos = Math.max(0, Math.min(slideCount - 1, pos + dir));
    galTarget = pos;
    track.scrollTo({ left: pos * w, behavior: reduced ? 'auto' : 'smooth' });
  };
  // Лента остановилась на копии — переносимся на настоящий кадр. Только когда она стоит ровно на кадре
  // и палец убран: раньше перескок срабатывал посреди свайпа, и лента уезжала на другое фото.
  const settle = () => {
    if (touching) return;
    const w = galW(), pos = Math.round(track.scrollLeft / w), k = off();
    if (Math.abs(track.scrollLeft - pos * w) > 2) return; // ещё едет к кадру — дождёмся остановки
    galTarget = null;
    if (!looped() || (pos >= k && pos < k + slideCount)) return;
    jump(pos < k ? 1 : -1);
  };
  let galRaf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(galRaf);
    galRaf = requestAnimationFrame(() => {
      const pos = Math.round(track.scrollLeft / galW());
      const i = slideCount ? (((pos - off()) % slideCount) + slideCount) % slideCount : 0;
      if (i !== slideNow) { slideNow = i; updateArrows(); }
    });
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 160);
  }, { passive: true });
  track.addEventListener('scrollend', () => { clearTimeout(settleTimer); settle(); });
  // палец или колесо мыши — дальше листает сам человек, цель стрелок забываем
  // Новое касание: лента под пальцем всё равно останавливается — если она на копиях, сразу переносим
  // на настоящие кадры (картинка та же), чтобы впереди всегда был запас и при быстрых свайпах.
  track.addEventListener('touchstart', () => {
    touching = true; galTarget = null;
    if (!looped()) return;
    const k = off(), pos = track.scrollLeft / galW();
    if (pos < k - 0.5) jump(1);
    else if (pos > k + slideCount - 0.5) jump(-1);
  }, { passive: true });
  const untouch = () => { touching = false; clearTimeout(settleTimer); settleTimer = setTimeout(settle, 160); };
  track.addEventListener('touchend', untouch, { passive: true });
  track.addEventListener('touchcancel', untouch, { passive: true });
  track.addEventListener('wheel', () => { galTarget = null; }, { passive: true });
  $('#galPrev').addEventListener('click', () => goStep(-1));
  $('#galNext').addEventListener('click', () => goStep(1));

  /* ---------- Фото на весь экран ----------
     Клик по фото (или кнопка в углу) открывает его крупно. Листается стрелками, клавишами ← →
     и свайпом; свайп вниз, Esc, крестик или клик мимо фото — закрыть. При закрытии листалка
     в окне машины встаёт на то фото, которое смотрели. */
  const lb = $('#lb'), lbImg = $('#lbImg'), lbStage = $('#lbStage');
  let lbList = [], lbI = 0, lbToken = 0, lbFocus = null, lbTimer = 0;
  const lbFade = reduced ? 0 : 170;
  const lbPreload = (i) => {
    const n = lbList.length;
    if (n > 1) [i + 1, i - 1].forEach((k) => { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = lbList[((k % n) + n) % n]; });
  };
  const lbSet = (i) => {
    lbI = i;
    $('#lbCount').textContent = lbList.length > 1 ? `${i + 1} / ${lbList.length}` : '';
    lbPreload(i);
  };
  // dir: 0 — просто показать; ±1 — старое фото уезжает, новое въезжает с другой стороны
  const lbShow = async (i, dir = 0, from = 0) => {
    const tok = ++lbToken;
    lbSet(i);
    if (dir && lbFade) {
      lbImg.style.transition = 'none';
      lbImg.style.transform = `translateX(${from}px)`;
      void lbImg.offsetWidth;
      lbImg.style.transition = `transform ${lbFade}ms ease-in, opacity ${lbFade}ms ease-in`;
      lbImg.style.transform = `translateX(${from - dir * 90}px)`;
      lbImg.style.opacity = '0';
      await new Promise((r) => setTimeout(r, lbFade));
      if (tok !== lbToken) return;
    }
    lbImg.classList.remove('is-in');
    lbImg.style.transition = 'none';
    lbImg.style.transform = dir ? `translateX(${dir * 90}px)` : '';
    lbImg.style.opacity = '';
    lbImg.src = lbList[i];
    try { await lbImg.decode(); } catch (e) { /* покажем как есть */ }
    if (tok !== lbToken) return;
    void lbImg.offsetWidth;
    lbImg.style.transition = '';
    lbImg.style.transform = '';
    lbImg.classList.add('is-in');
  };
  const lbBack = () => { // палец отпустили, не долистав, — фото возвращается на место
    lbImg.style.transition = ''; lbImg.style.transform = ''; lbImg.style.opacity = ''; lb.style.backgroundColor = '';
  };
  const lbStep = (dir, from = 0) => {
    const n = lbList.length;
    if (n < 2) { lbBack(); return; }
    lbShow((((lbI + dir) % n) + n) % n, dir, from);
  };
  const openLb = (i, byKey) => {
    const c = modalCar;
    if (!c || !c.photosBig.length) return;
    clearTimeout(lbTimer);
    lbList = c.photosBig;
    lbImg.alt = c.name;
    $('#lbName').textContent = c.name;
    $('#lbPrev').hidden = $('#lbNext').hidden = lbList.length < 2;
    lbFocus = document.activeElement && document.activeElement !== document.body ? document.activeElement : $('#galFull');
    lb.hidden = false;
    lbShow(Math.max(0, Math.min(lbList.length - 1, i)));
    requestAnimationFrame(() => requestAnimationFrame(() => lb.classList.add('is-open')));
    // с клавиатуры — фокус на крестик (видно кольцо), пальцем или мышью — на само окно, без кольца
    (byKey ? $('#lbX') : lb).focus({ preventScroll: true });
  };
  const closeLb = () => {
    if (lb.hidden || !lb.classList.contains('is-open')) return;
    lbToken++;
    lb.classList.remove('is-open');
    lbImg.classList.remove('is-in');
    lb.style.backgroundColor = '';
    // листалка в окне машины — на то же фото
    if (slideCount > 1 && lbI !== slideNow) {
      track.style.scrollSnapType = 'none';
      track.scrollLeft = (off() + lbI) * galW();
      requestAnimationFrame(() => { track.style.scrollSnapType = ''; });
      slideNow = lbI; galTarget = null; updateArrows();
    }
    lbTimer = setTimeout(() => { lb.hidden = true; lbImg.style.cssText = ''; }, 300);
    if (lbFocus && lbFocus.isConnected) lbFocus.focus({ preventScroll: true });
  };
  track.addEventListener('click', (e) => { if (e.target.closest('.gal__slide--photo')) openLb(slideNow); });
  $('#galFull').addEventListener('click', (e) => openLb(slideNow, e.detail === 0));
  $('#lbX').addEventListener('click', closeLb);
  $('#lbPrev').addEventListener('click', () => lbStep(-1));
  $('#lbNext').addEventListener('click', () => lbStep(1));
  lbStage.addEventListener('click', (e) => { if (e.target === lbStage) closeLb(); });
  // Клавиши, пока открыто фото, не доходят до окна машины (иначе Esc закрыл бы и его)
  window.addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') lbStep(e.key === 'ArrowRight' ? 1 : -1);
    else if (e.key === 'Tab') {
      const f = $$('button', lb).filter((b) => !b.hidden && b.offsetParent);
      const k = f.indexOf(document.activeElement);
      e.preventDefault();
      if (f.length) f[k < 0 ? (e.shiftKey ? f.length - 1 : 0) : (k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    } else return;
    e.stopImmediatePropagation();
  }, true);
  // Свайп: влево/вправо — листать, вниз — закрыть
  let sw = null;
  lbStage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { sw = null; return; }
    sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, dy: 0, axis: '' };
  }, { passive: true });
  lbStage.addEventListener('touchmove', (e) => {
    if (!sw || e.touches.length !== 1) return;
    sw.dx = e.touches[0].clientX - sw.x; sw.dy = e.touches[0].clientY - sw.y;
    if (!sw.axis && Math.hypot(sw.dx, sw.dy) > 8) sw.axis = Math.abs(sw.dx) > Math.abs(sw.dy) ? 'x' : 'y';
    if (!sw.axis) return;
    lbImg.style.transition = 'none';
    if (sw.axis === 'x') lbImg.style.transform = `translateX(${sw.dx}px)`;
    else {
      const dy = Math.max(0, sw.dy);
      lbImg.style.transform = `translateY(${dy}px) scale(${1 - Math.min(dy / 2000, 0.12)})`;
      lb.style.backgroundColor = `rgba(4, 5, 8, ${1 - Math.min(dy / 600, 0.5)})`;
    }
  }, { passive: true });
  const swEnd = () => {
    if (!sw) return;
    const { dx, dy, axis } = sw; sw = null;
    if (axis === 'x' && Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1, dx);
    else if (axis === 'y' && dy > 100) closeLb();
    else lbBack();
  };
  lbStage.addEventListener('touchend', swEnd, { passive: true });
  lbStage.addEventListener('touchcancel', swEnd, { passive: true });

  const fillFav = (c) => {
    const on = favs.has(c.slug);
    $('#mFav').setAttribute('aria-pressed', String(on));
    $('#mFavText').textContent = on ? t().favRemove : t().favAdd;
  };
  const carUrl = (c) => {
    const u = new URL(location.href);
    u.hash = '';
    if (c) u.searchParams.set('car', c.slug); else u.searchParams.delete('car');
    return u.toString();
  };
  const setUrl = (c) => { try { history.replaceState(null, '', carUrl(c)); } catch (e) {} };
  let shareTimer = 0;
  const fillModal = (c, keepSlide) => {
    const d = t();
    if (keepSlide) { // при смене языка подписи меняем, а листалку не сбрасываем
      $$('.gal__cap', track).forEach((cap) => { const i = +cap.dataset.v; cap.textContent = `${[d.views.side, d.views.front, d.views.rear][i]} · ${d.drawNote}`; });
      $('#galTag').innerHTML = tag(c);
    } else fillGallery(c);
    fillFav(c);
    clearTimeout(shareTimer);
    $('#mShareText').textContent = d.share;
    $('#mShare').classList.remove('is-done');
    if (!keepSlide) $('#mShareField').hidden = true;
    $('#mTitle').textContent = c.name;
    $('#mPrice').innerHTML = fmt(c.price) + (isDrop(c)
      ? ` <s class="modal__old">${fmt(c.oldPrice)}</s><span class="modal__drop">${esc(d.dropBy(fmt(c.oldPrice - c.price)))}</span>` : '');
    fillCmpBtn(c);
    $('#mMonth').textContent = d.perMonth(fmt(cardPay(c.price)));
    const rows = [
      [d.spec.year, c.year], [d.spec.mileage, c.km ? c.km.toLocaleString('ru-RU') + ' ' + d.km : d.isNew],
      [c.total ? d.spec.rangeBat : d.spec.range, rangeTxt(c)], [d.spec.total, totalTxt(c)], [d.spec.battery, batTxt(c)], [d.spec.accel, accTxt(c)],
      [d.spec.body, d.bodyOne[c.body]], [d.spec.engine, word(c.engine)], [d.spec.gear, word(c.gear)],
      [d.spec.drive, word(c.drive)], [d.spec.color, word(c.color)]
    ].filter((r) => r[1]);
    $('#mSpecs').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('#mSpecNote').hidden = !(c.range || c.battery || c.accel);
    $('#mWa').href = waUrl(d.waCar(`${c.name} ${c.year}, ${fmt(c.price)}`));
  };
  const openModal = (c, from) => {
    clearTimeout(closeTimer);
    modalCar = c; lastFocus = from || document.activeElement;
    fillModal(c);
    modal.hidden = false;
    resetTrack();
    updateArrows();
    setUrl(c);
    updateBar();
    document.body.classList.add('is-locked');
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    $('.modal__x', modal).focus({ preventScroll: true });
  };
  const closeModal = () => {
    if (modal.hidden) return;
    if (!lb.hidden) closeLb();
    modal.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    setUrl(null);
    closeTimer = setTimeout(() => { modal.hidden = true; modalCar = null; updateBar(); }, 380);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/input|select|textarea/i.test(e.target.tagName)) {
      goStep(e.key === 'ArrowRight' ? 1 : -1);
    }
    if (e.key === 'Tab') { // фокус не уходит из окна
      const f = $$('a[href], button:not([disabled])', modal);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $('#mFav').addEventListener('click', () => { if (modalCar) toggleFav(modalCar, $('#mFav')); });
  let mCmpTimer = 0;
  const fillCmpBtn = (c) => {
    clearTimeout(mCmpTimer);
    const on = cmp.includes(c.slug);
    $('#mCmp').setAttribute('aria-pressed', String(on));
    $('#mCmpText').textContent = on ? t().cmpIn : t().cmpAdd;
  };
  $('#mCmp').addEventListener('click', () => {
    if (!modalCar) return;
    if (!toggleCmp(modalCar)) { // уже 3 машины
      $('#mCmpText').textContent = t().cmpMax;
      clearTimeout(mCmpTimer);
      mCmpTimer = setTimeout(() => modalCar && fillCmpBtn(modalCar), 2200);
    }
  });

  /* ---------- Сравнение машин ---------- */
  const MAXC = 3;
  const cmpEl = $('#cmp'), cmpBar = $('#cmpbar'), cmpTable = $('#cmpTable');
  let cmpTimer = 0, cmpFocus = null, warnTimer = 0;
  const saveCmp = () => { try { localStorage.setItem('nm:cmp', JSON.stringify(cmp)); } catch (e) {} };
  const cmpCars = () => cmp.map((s) => cars.find((c) => c.slug === s)).filter(Boolean);
  const renderCmpBar = (warn) => {
    const n = loading ? 0 : cmpCars().length, d = t();
    cmpBar.classList.toggle('is-shown', n > 0);
    $('#cmpOpen').disabled = n < 2;
    clearTimeout(warnTimer);
    cmpBar.classList.toggle('is-warn', !!warn);
    $('#cmpTxt').textContent = warn || (n < 2 ? d.cmpOne : d.cmpN(n));
    if (warn) warnTimer = setTimeout(() => renderCmpBar(), 2400);
  };
  function syncCmp() {
    if (!loading) {
      const before = cmp.length;
      cmp = cmp.filter((s) => cars.some((c) => c.slug === s && c.status !== 'sold'));
      if (cmp.length !== before) saveCmp();
    }
    $$('.car', carsEl).forEach((el) => {
      const b = $('.car__cmp', el); if (!b) return;
      const c = cars.find((x) => x.id === el.dataset.id);
      b.setAttribute('aria-pressed', String(!!c && cmp.includes(c.slug)));
    });
    if (modalCar) fillCmpBtn(modalCar);
    renderCmpBar();
    if (!cmpEl.hidden) { if (cmpCars().length >= 2) renderCmpTable(); else closeCmp(); }
  }
  // true — получилось, false — уже 3 машины
  function toggleCmp(c) {
    const i = cmp.indexOf(c.slug);
    if (i >= 0) cmp.splice(i, 1);
    else if (cmp.length >= MAXC) { renderCmpBar(t().cmpMax); return false; }
    else cmp.push(c.slug);
    saveCmp(); syncCmp();
    return true;
  }
  function renderCmpTable() {
    const list = cmpCars(), d = t();
    const mon = (c) => cardPay(c.price);
    const pick = (f, better) => { const v = list.map(f); const b = v.reduce((a, x) => (better(x, a) ? x : a)); return v.every((x) => x === b) ? null : b; };
    const best = {
      price: pick((c) => c.price, (x, a) => x < a), year: pick((c) => c.year, (x, a) => x > a),
      km: pick((c) => c.km, (x, a) => x < a), month: pick(mon, (x, a) => x < a)
    };
    // запас хода и разгон сравниваем, только если данные есть у всех (и запас измерен одинаково)
    if (list.every((c) => c.range && c.cycle === list[0].cycle)) best.range = pick((c) => c.range, (x, a) => x > a);
    if (list.every((c) => c.accel)) best.accel = pick((c) => c.accel, (x, a) => x < a);
    const row = (label, f, key, raw) => `<tr><th scope="row" class="cmp__lbl">${esc(label)}</th>${list.map((c) => {
      const hit = key && best[key] != null && raw(c) === best[key];
      return `<td${hit ? ' class="is-best"' : ''}>${f(c)}</td>`;
    }).join('')}</tr>`;
    cmpTable.style.setProperty('--n', list.length);
    cmpTable.innerHTML = `<thead><tr><th class="cmp__lbl"><span class="sr">${esc(d.cmpTitle)}</span></th>${list.map((c) =>
      `<th scope="col">${c.photos.length ? `<div class="cmp__pic">${imgHTML(c.photos[0], c)}</div>` : ``}<p class="cmp__name">${esc(c.name)}</p></th>`).join('')}</tr></thead><tbody>` +
      row(d.cmpPrice, (c) => `<b class="cmp__price">${fmt(c.price)}</b>${isDrop(c) ? ` <s class="car__old">${fmt(c.oldPrice)}</s>` : ''}`, 'price', (c) => c.price) +
      row(d.cmpMonth, (c) => `≈ ${fmt(mon(c))}`, 'month', mon) +
      row(d.spec.year, (c) => esc(c.year || '—'), 'year', (c) => c.year) +
      row(d.spec.mileage, (c) => esc(c.km ? c.km.toLocaleString('ru-RU') + ' ' + d.km : d.isNew), 'km', (c) => c.km) +
      (list.some((c) => c.range) ? row(d.spec.rangeBat, (c) => esc(rangeTxt(c) || '—'), 'range', (c) => c.range) : '') +
      (list.some((c) => c.total) ? row(d.spec.total, (c) => esc(totalTxt(c) || '—')) : '') +
      (list.some((c) => c.battery) ? row(d.spec.battery, (c) => esc(batTxt(c) || '—')) : '') +
      (list.some((c) => c.accel) ? row(d.spec.accel, (c) => esc(accTxt(c) || '—'), 'accel', (c) => c.accel) : '') +
      row(d.spec.body, (c) => esc(d.bodyOne[c.body] || '—')) +
      row(d.spec.engine, (c) => esc(word(c.engine) || '—')) +
      row(d.spec.gear, (c) => esc(word(c.gear) || '—')) +
      row(d.spec.drive, (c) => esc(word(c.drive) || '—')) +
      row(d.spec.color, (c) => esc(word(c.color) || '—')) +
      `<tr class="cmp__acts-row"><th class="cmp__lbl"></th>${list.map((c) => `<td><div class="cmp__acts">
        <button type="button" class="btn btn--ghost btn--small" data-cmore="${esc(c.slug)}">${esc(d.cmpMore)}</button>
        <button type="button" class="cmp__rm" data-crm="${esc(c.slug)}">${esc(d.cmpRemove)}</button></div></td>`).join('')}</tr></tbody>`;
  }
  const openCmp = () => {
    if (cmpCars().length < 2) return;
    clearTimeout(cmpTimer);
    cmpFocus = document.activeElement;
    renderCmpTable();
    cmpEl.hidden = false;
    $('.cmp__scroll', cmpEl).scrollLeft = 0;
    document.body.classList.add('is-locked');
    updateBar();
    requestAnimationFrame(() => requestAnimationFrame(() => cmpEl.classList.add('is-open')));
    $('.modal__x', cmpEl).focus({ preventScroll: true });
  };
  function closeCmp(keepLock) {
    if (cmpEl.hidden) return;
    cmpEl.classList.remove('is-open');
    if (!keepLock) document.body.classList.remove('is-locked');
    cmpTimer = setTimeout(() => { cmpEl.hidden = true; updateBar(); }, 380);
    if (!keepLock && cmpFocus && document.contains(cmpFocus)) cmpFocus.focus({ preventScroll: true });
  }
  $('#cmpOpen').addEventListener('click', openCmp);
  $('#cmpClear').addEventListener('click', () => { cmp = []; saveCmp(); syncCmp(); });
  cmpEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-cclose]')) { closeCmp(); return; }
    const more = e.target.closest('[data-cmore]');
    if (more) {
      const c = cars.find((x) => x.slug === more.dataset.cmore);
      if (!c) return;
      closeCmp(true);
      openModal(c, $('#cmpOpen'));
      return;
    }
    const rm = e.target.closest('[data-crm]');
    if (rm) { const c = cars.find((x) => x.slug === rm.dataset.crm); if (c) toggleCmp(c); }
  });
  document.addEventListener('keydown', (e) => {
    if (cmpEl.hidden) return;
    if (e.key === 'Escape') closeCmp();
    if (e.key === 'Tab') {
      const f = $$('button:not([disabled])', cmpEl);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // «Поделиться»: на телефоне — системное меню (WhatsApp, Telegram…), на компьютере — копируем ссылку
  const copyOld = (text) => new Promise((ok, fail) => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
      ta.remove();
  });
  // сначала современный способ, если браузер не разрешил — старый
  const copyText = (text) => (navigator.clipboard && window.isSecureContext
    ? navigator.clipboard.writeText(text).catch(() => copyOld(text))
    : copyOld(text));
  const shareField = $('#mShareField');
  $('#mShare').addEventListener('click', () => {
    if (!modalCar) return;
    const c = modalCar, url = carUrl(c), d = t();
    if (navigator.share && matchMedia('(hover: none)').matches) {
      navigator.share({ title: `${c.name} ${c.year}`, text: d.shareText(`${c.name} ${c.year}, ${fmt(c.price)}`), url }).catch(() => {});
      return;
    }
    copyText(url).then(() => {
      $('#mShareText').textContent = d.copied;
      $('#mShare').classList.add('is-done');
      clearTimeout(shareTimer);
      shareTimer = setTimeout(() => { $('#mShareText').textContent = t().share; $('#mShare').classList.remove('is-done'); }, 2200);
    }).catch(() => { // скопировать не дали — показываем ссылку, её можно скопировать руками
      shareField.hidden = false;
      shareField.value = url;
      shareField.focus();
      shareField.select();
    });
  });
  // Открыли сайт по ссылке на машину (…?car=toyota-camry-2021) — сразу показываем её
  let urlTried = false;
  const openFromUrl = () => {
    const slug = new URLSearchParams(location.search).get('car');
    if (!slug || urlTried) return;
    const c = cars.find((x) => x.slug === slug);
    if (!c) return;
    urlTried = true;
    if (c.status === 'sold') { setUrl(null); return; }
    openModal(c, null);
  };

  $('#mCalc').addEventListener('click', () => {
    if (!modalCar) return;
    const p = $('#cPrice');
    p.value = Math.min(+p.max, Math.max(+p.min, Math.round(modalCar.price / 10000) * 10000));
    $('#cFor').textContent = modalCar.name; $('#cFor').hidden = false;
    closeModal();
    openWin('credit', $('#mCalc'));
  });

  /* ---------- Калькулятор ---------- */
  const cPrice = $('#cPrice'), cDown = $('#cDown');
  let months = credit.defaultMonths;
  const renderTerms = () => {
    $('#terms').innerHTML = credit.months.map((m) =>
      `<button type="button" class="chip" role="radio" data-m="${m}" aria-checked="${m === months}">${esc(t().months(m))}</button>`).join('');
  };
  $('#terms').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    months = +b.dataset.m; renderTerms(); calc(true);
  });
  const fill = (inp) => inp.style.setProperty('--p', ((inp.value - inp.min) / (inp.max - inp.min)) * 100 + '%');
  // число плавно «докручивается» до нового значения (по времени, а не по кадрам)
  const outEl = $('#cMonthly');
  let shownPay = 0, shownRing = [0, 0, 0], payAnim = 0;
  const animatePay = (to, animate, ring, dur = 450) => {
    cancelAnimationFrame(payAnim);
    if (!animate || reduced) { shownPay = to; shownRing = ring; outEl.textContent = fmt(to); drawRing(ring); return; }
    const from = shownPay, ring0 = shownRing, t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const k = 1 - Math.pow(1 - p, 3);
      shownPay = from + (to - from) * k; shownRing = ring.map((v, i) => ring0[i] + (v - ring0[i]) * k); drawRing(shownRing);
      outEl.textContent = fmt(p < 1 ? Math.round(shownPay / 100) * 100 : to);
      if (p < 1) payAnim = requestAnimationFrame(step);
    };
    payAnim = requestAnimationFrame(step);
  };
  let lastCalc = {};
  const calc = (animate, ms) => {
    const price = +cPrice.value, pct = +cDown.value;
    const down = Math.round(price * pct / 100);
    const pay = monthly(price - down, months);
    $('#cPriceOut').textContent = fmt(price);
    $('#cDownOut').textContent = t().down(pct, fmt(down));
    $('#cNote').textContent = t().calcNote(credit.rate, fmt(price - down));
    fill(cPrice); fill(cDown);
    const loan = price - down, over = Math.max(0, pay * months - loan), all = down + loan + over;
    $('#lgDown').textContent = fmt(down); $('#lgLoan').textContent = fmt(loan); $('#lgOver').textContent = '≈ ' + fmt(Math.round(over / 1000) * 1000);
    outEl.classList.toggle('is-long', pay >= 1e6);
    animatePay(pay, animate, [down, loan, over].map((v) => v / all * 100), ms);
    lastCalc = { price, down, pay };
    updateWa();
  };
  cPrice.addEventListener('input', () => calc(false));
  cDown.addEventListener('input', () => calc(false));

  /* ---------- 3D-машина: библиотека грузится один раз, не вышло — остаётся рисунок ---------- */
  let car3dMod = null;
  const load3d = () => car3dMod || (car3dMod = import('./car3d.js?v=8'));

  /* ---------- Окна на весь экран: «Примерка» (#wrap) и «Калькулятор» (#credit) ----------
     Открываются «волной» от нажатой кнопки. Кнопка «Назад» на телефоне закрывает окно, ссылка вида …/#wrap открывает его сразу. */
  let winOpen = null, winFrom = null, winTimer = 0;
  const winBare = () => location.pathname + location.search;
  const showWin = (id, from) => {
    const w = document.getElementById(id); if (!w || winOpen === w) return;
    if (winOpen) hideWin(true);
    clearTimeout(winTimer); winOpen = w; winFrom = from || null;
    const r = from && from.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const x = r && r.width ? Math.min(W, Math.max(0, r.left + r.width / 2)) : W / 2, y = r && r.width ? Math.min(H, Math.max(0, r.top + r.height / 2)) : H / 2;
    const R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 4, wave = $('.win__wave', w);
    wave.style.cssText = `left:${x - R}px;top:${y - R}px;width:${2 * R}px;height:${2 * R}px`;
    w.hidden = false; w.classList.remove('is-done'); void w.offsetWidth; w.classList.add('is-open');
    document.body.classList.add('is-locked');
    $$('body > *').forEach((el) => { if (!el.classList.contains('win') && el.tagName !== 'SCRIPT') el.inert = true; });
    $('[data-wclose]', w).focus({ preventScroll: true });
    winTimer = setTimeout(() => w.classList.add('is-done'), reduced ? 0 : 700);   // после волны фон обычный: экран можно повернуть
    if (id === 'wrap') studioStart(); else calcStart();
  };
  const hideWin = (fast) => {
    const w = winOpen; if (!w) return;
    clearTimeout(winTimer); winOpen = null;
    if (id3(w)) studioStop();
    w.classList.remove('is-done'); void w.offsetWidth; w.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    $$('body > *').forEach((el) => { el.inert = false; });
    if (winFrom && winFrom.isConnected) winFrom.focus({ preventScroll: true });
    if (fast || reduced) w.hidden = true; else winTimer = setTimeout(() => { w.hidden = true; }, 640);
  };
  const id3 = (w) => w.id === 'wrap';
  const openWin = (id, from) => {
    if (winOpen) return;
    try { history.pushState({ win: id }, '', winBare() + '#' + id); } catch (e) {}
    showWin(id, from);
  };
  const closeWin = () => {
    if (!winOpen) return;
    if (history.state && history.state.win && !history.state.first) { history.back(); return; }
    try { history.replaceState(null, '', winBare()); } catch (e) {}
    hideWin();
  };
  addEventListener('popstate', () => { const s = history.state; if (s && s.win) showWin(s.win); else hideWin(); });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#wrap"], a[href="#credit"]');
    if (a) { e.preventDefault(); e.stopPropagation(); setMenu(false); $('#cFor').hidden = true; openWin(a.getAttribute('href').slice(1), a.offsetParent ? a : null); return; }
    if (e.target.closest('[data-wclose]')) closeWin();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && winOpen) { e.stopPropagation(); closeWin(); } }, true);

  /* ---------- Калькулятор: кольцо «взнос / кредит / переплата» ---------- */
  const ringParts = $$('#credit .ringc circle').slice(1);
  const drawRing = (a) => {   // a — доли от 0 до 100
    let at = 0;
    ringParts.forEach((c, i) => { const len = Math.max(0, a[i] - (a[i] > 1.4 ? 1 : 0)); c.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(100 - len).toFixed(2)}`); c.setAttribute('stroke-dashoffset', (-at).toFixed(2)); at += a[i]; });
  };
  const calcStart = () => { shownPay = 0; shownRing = [0, 0, 0]; calc(true, 1100); };

  /* ---------- Примерка: 3D-машина, цвет, плёнка, диски, фон ---------- */
  const ST_KEY = 'nm2:studio', stBase = { color: '#2f4d3e', film: 'gloss', rims: '#c3c8ce', scene: 'day' };
  let st = { ...stBase };
  try { const s = JSON.parse(localStorage.getItem(ST_KEY) || '{}'); Object.keys(stBase).forEach((k) => { if (typeof s[k] === 'string' && (k === 'color' ? /^#[0-9a-f]{6}$/i.test(s[k]) : $(`#stOpts [data-key="${k}"] [data-v="${s[k]}"]`))) st[k] = s[k]; }); } catch (e) {}
  const stCar = $('#stCar'), stWait = $('#stWait'), stLamp = $('#stLamp'), stSpin = $('#stSpin'), stOwn = $('#stOwn'), stOwnIn = $('#stOwnIn');
  const stGroups = $$('#stOpts [data-key]');
  $$('.st__c[data-v]').forEach((b) => b.style.setProperty('--sw', b.dataset.v));
  let st3 = null, stLoading = null, stState = '';
  const stPick = (k) => $(`#stOpts [data-key="${k}"] [aria-checked="true"]`);
  const stColorName = () => { const b = stPick('color'); return b ? b.getAttribute('aria-label') : `${stOwnIn.getAttribute('aria-label')} ${st.color}`; };
  const wrapName = () => `${stColorName()}, ${(stPick('film') || {}).textContent || ''}`.trim();
  const rimsName = () => ((stPick('rims') || {}).textContent || '').trim();
  const stSay = (s) => { stState = s; stWait.hidden = !s; stWait.classList.toggle('is-bad', s === 'bad'); if (s) $('span', stWait).textContent = s === 'bad' ? t().stBad : t().stLoad; };
  const studioSync = () => {
    stGroups.forEach((g) => {
      const all = $$('[data-v]', g); let on = null;
      all.forEach((b) => { const y = b.dataset.v === st[g.dataset.key]; if (y) on = b; b.setAttribute('aria-checked', String(y)); b.tabIndex = y ? 0 : -1; });
      if (!on) all[0].tabIndex = 0;
    });
    const own = !stPick('color'); stOwn.classList.toggle('is-on', own); if (own) stOwnIn.value = st.color;
    $$('.st__bg').forEach((b) => b.classList.toggle('is-on', b.classList.contains('st__bg--' + st.scene)));
    $('#stTag').textContent = wrapName(); if (stState) stSay(stState);
    updateWa();
  };
  const studioSet = (o) => {
    const was = st; st = { ...st, ...o };
    if (st3) { if (was.color !== st.color || was.film !== st.film) st3.paint(st.color, st.film, reduced); if (was.rims !== st.rims) st3.rims(st.rims); }
    try { localStorage.setItem(ST_KEY, JSON.stringify(st)); } catch (e) {}
    studioSync();
  };
  stGroups.forEach((g) => {
    g.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) studioSet({ [g.dataset.key]: b.dataset.v }); });
    g.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || !e.target.dataset.v) return;
      const all = $$('[data-v]', g), n = all[(all.indexOf(e.target) + d + all.length) % all.length];
      e.preventDefault(); studioSet({ [g.dataset.key]: n.dataset.v }); n.focus();
    });
  });
  stOwnIn.addEventListener('input', () => studioSet({ color: stOwnIn.value }));
  stOwnIn.addEventListener('click', () => studioSet({ color: stOwnIn.value }));
  const stEnter = () => {   // машина въезжает справа, колёса крутятся в такт
    if (!st3 || !winOpen) return;
    stSpin.setAttribute('aria-pressed', 'false'); stLamp.setAttribute('aria-pressed', 'true'); st3.orbit(0); st3.lamps(true);
    if (reduced) { st3.face(); return; }
    st3.driveIn(1700, 7);
    if (stCar.animate) stCar.animate([{ transform: 'translateX(112%)' }, { transform: 'none' }], { duration: 1700, easing: 'cubic-bezier(.215,.61,.355,1)' });
  };
  const studioStart = () => {
    if (st3) { setTimeout(stEnter, reduced ? 0 : 420); return; }
    if (stLoading) return;
    stSay('load');
    const wait = new Promise((r) => setTimeout(r, reduced ? 0 : 700));   // сначала волна, потом тяжёлая работа: чтобы не дёргалось
    stLoading = Promise.all([load3d(), wait])
      .then(([m]) => m.createCar(stCar, { view: 6, color: st.color, film: st.film, yaw: 0.62, onLost: () => { st3 = null; stLoading = null; stSay('bad'); } }))
      .then((c) => { st3 = c; st3.rims(st.rims); st3.paint(st.color, st.film, true); stSay(''); stEnter(); })
      .catch(() => { stLoading = null; stSay('bad'); });
  };
  const studioStop = () => { if (st3) { st3.orbit(0); stSpin.setAttribute('aria-pressed', 'false'); } };
  const stToggle = (b) => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); return on; };
  stLamp.addEventListener('click', () => { const on = stToggle(stLamp); if (st3) st3.lamps(on); });
  stSpin.addEventListener('click', () => { const on = stToggle(stSpin); if (st3) st3.orbit(on ? 0.7 : 0); });
  $('#stRand').addEventListener('click', () => {
    const any = (k) => { const a = $$(`#stOpts [data-key="${k}"] [data-v]`).map((b) => b.dataset.v).filter((v) => v !== st[k]); return a[Math.floor(Math.random() * a.length)]; };
    studioSet({ color: any('color'), film: any('film'), rims: any('rims'), scene: any('scene') });
    if (st3 && !reduced && stSpin.getAttribute('aria-pressed') !== 'true') st3.whirl();
  });
  /* картинка на память: фон, машина и подпись */
  $('#stSave').addEventListener('click', () => {
    if (!st3) return;
    const src = st3.snap(), W = 1600, H = 1000, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
    const sky = { night: ['#0f0b22', '#2a2058', '#171130', '#08060f'], dawn: ['#4b4a86', '#ffb27c', '#6d4a57', '#2c2130'], day: ['#eef2f6', '#fbfcfd', '#dfe3e7', '#c9ced4'] }[st.scene];
    const grad = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, y0, W, y1 - y0); };
    grad(0, 620, sky[0], sky[1]); grad(620, H, sky[2], sky[3]);
    const k = Math.min(1.5 * W / src.width, W / src.width), w = src.width * k, h = src.height * k; g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
    g.fillStyle = st.scene === 'day' ? '#16181c' : '#fff'; g.font = `700 44px ${getComputedStyle(document.body).fontFamily}`; g.fillText('Neo Motors', 60, H - 96);
    g.font = `400 30px ${getComputedStyle(document.body).fontFamily}`; g.fillText(`${wrapName()} · ${rimsName()}`, 60, H - 50);
    c.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'neo-motors.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      const tag = $('#stTag'); tag.textContent = t().stSaved; setTimeout(studioSync, 1800);
    }, 'image/png');
  });

  /* ---------- Экономия на электромобиле ---------- */
  const evKm = $('#evKm'), evFuel = $('#evFuel'), evKwh = $('#evKwh');
  const evCalc = () => {
    if (!evKm) return;
    const km = +evKm.value, fuel = Math.max(0, +evFuel.value || 0), kwh = Math.max(0, +evKwh.value || 0);
    const gas = km / 100 * 10 * fuel, el = km / 100 * 20 * kwh, mx = Math.max(gas, el, 1);
    $('#evKmOut').textContent = t().kmMonth(km.toLocaleString('ru-RU').replace(/\s/g, '\u00a0'));
    $('#evGasV').textContent = t().perMonthShort(fmt(Math.round(gas / 100) * 100));
    $('#evElV').textContent = t().perMonthShort(fmt(Math.round(el / 100) * 100));
    $('#evGasBar').style.transform = `scaleX(${gas / mx})`;
    $('#evElBar').style.transform = `scaleX(${el / mx})`;
    const yr = Math.round((gas - el) * 12 / 1000) * 1000;
    $('#evYear').textContent = yr > 0 ? '≈ ' + fmt(yr) : '—';
    fill(evKm);
  };
  [evKm, evFuel, evKwh].forEach((x) => x && x.addEventListener('input', evCalc));

  /* ---------- WhatsApp ---------- */
  const waUrl = (text) => `https://wa.me/${digits(CFG.whatsapp)}?text=${encodeURIComponent(text)}`;
  const updateWa = () => {
    $$('[data-wa="general"]').forEach((a) => { a.href = waUrl(t().waHello); });
    $$('[data-wa="order"]').forEach((a) => { a.href = waUrl(t().waOrder); });
    $$('[data-wa="wrap"]').forEach((a) => { a.href = waUrl(t().waWrap(wrapName(), rimsName())); });
    $$('[data-wa="credit"]').forEach((a) => {
      a.href = waUrl(t().waCredit(fmt(lastCalc.price || 0), fmt(lastCalc.down || 0), months, fmt(lastCalc.pay || 0)));
    });
  };

  /* ---------- Форма «Продать авто» ---------- */
  const form = $('#sellForm');
  const phoneMask = (v) => {
    let d = digits(v);
    if (d.startsWith('8')) d = '7' + d.slice(1);
    if (d && !d.startsWith('7')) d = '7' + d;
    // номер без +7: «701…», «705…» — после кода страны 0 не бывает, значит 7 здесь часть номера
    if (d.startsWith('70')) d = '7' + d;
    d = d.slice(0, 11);
    if (!d) return '';
    let s = '+7';
    if (d.length > 1) s += ' (' + d.slice(1, 4);
    if (d.length >= 4) s += ')';
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  };
  form.phone.addEventListener('input', () => { form.phone.value = phoneMask(form.phone.value); });
  // набрали 10 цифр без +7 («777 242 13 44») — дописываем код страны, когда человек ушёл с поля
  form.phone.addEventListener('blur', () => { const d = digits(form.phone.value); if (d.length === 10) form.phone.value = phoneMask('7' + d); });
  form.year.addEventListener('input', () => { form.year.value = digits(form.year.value).slice(0, 4); });
  form.want.addEventListener('input', () => {
    if (form.want.value.length > 60) form.want.value = form.want.value.slice(0, 60);
  });
  const checks = {
    car: (v) => v.trim().length >= 2,
    year: (v) => +v >= 1990 && +v <= new Date().getFullYear() + 1,
    phone: (v) => digits(v).length === 11
  };
  const validate = (name) => {
    const ok = checks[name](form[name].value);
    form[name].closest('.field').classList.toggle('is-bad', !ok);
    form[name].setAttribute('aria-invalid', String(!ok));
    return ok;
  };
  Object.keys(checks).forEach((n) => form[n].addEventListener('blur', () => { if (form[n].value) validate(n); }));
  Object.keys(checks).forEach((n) => form[n].addEventListener('input', () => {
    if (form[n].closest('.field').classList.contains('is-bad')) validate(n);
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (digits(form.phone.value).length === 10) form.phone.value = phoneMask('7' + digits(form.phone.value));
    const bad = Object.keys(checks).filter((n) => !validate(n));
    if (bad.length) { form[bad[0]].focus(); return; }
    const url = waUrl(t().waSell({ car: form.car.value.trim(), year: form.year.value, want: form.want.value, phone: form.phone.value }));
    $('.form__ok', form).hidden = false;
    window.open(url, '_blank', 'noopener');
  });

  /* ---------- Машина на главной: приезжает после загрузки страницы ---------- */
  // Пока у сцены нет класса is-ready, машина ждёт за правым краем экрана, все её анимации стоят на паузе.
  (() => {
    const stage = $('.stage'), car = $('#heroCar');
    if (!stage || !car) return;
    let done = false;
    // старт ровно за правым краем экрана: машина приезжает сразу, без пустой паузы, и путь одинаковый на любом экране
    const place = () => {
      if (done) return;
      const left = stage.getBoundingClientRect().left + car.offsetLeft;
      car.style.setProperty('--from', `${Math.ceil(window.innerWidth - left + 12)}px`);
    };
    // запуск через два кадра: браузер успевает нарисовать машину за краем до того, как она поедет
    // пока на сайте окно пароля (gate.js), машина ждёт и приезжает уже после входа
    const locked = () => document.documentElement.classList.contains('ra-locked');
    document.addEventListener('nm:unlock', () => setTimeout(start, reduced ? 0 : 450), { once: true });
    const start = () => {
      if (done || locked()) return;
      place(); done = true;
      requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-ready')));
    };
    place();
    window.addEventListener('resize', place);
    if (reduced) { start(); return; }
    const afterLoad = () => setTimeout(start, 350);
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
    setTimeout(start, 3500); // запасной таймер: если что-то долго грузится, машина всё равно приедет
    // Обновление страницы: браузер ещё показывает старую страницу со стоящей машиной, потом новую — где она
    // только въезжает. Получалось «мигание». Прячем машину на старой странице сразу при уходе.
    // (ссылки tel:/WhatsApp тоже вызывают это событие, но страница остаётся — тогда машина возвращается)
    window.addEventListener('beforeunload', () => {
      stage.classList.add('is-leaving');
      setTimeout(() => stage.classList.remove('is-leaving'), 1500);
    });
    window.addEventListener('pageshow', () => stage.classList.remove('is-leaving'));
  })();

  /* ---------- Машина на главной уезжает при прокрутке вниз ---------- */
  (() => {
    const go = $('#heroGo'), stage = $('.stage');
    if (!go || !stage || reduced) return;
    const rolls = $$('.hcar__roll', go);
    let from = 0, len = 1, target = 0, cur = 0, raf = 0, prev = 0;
    // отъезд начинается, когда машина поднялась примерно до середины экрана (на телефоне она ниже),
    // и растянут почти на целый экран прокрутки — уезжает не спеша
    const measure = () => {
      const top = stage.getBoundingClientRect().top + window.scrollY;
      from = Math.max(0, top - window.innerHeight * 0.5);
      len = window.innerHeight * 0.85;
    };
    const paint = (p) => {
      if (p < 0.0005) { go.style.transform = go.style.opacity = ''; rolls.forEach((r) => { r.style.transform = ''; }); return; }
      const w = go.offsetWidth;
      const x = -p * p * w * 1.3;                 // разгон: сначала медленно, потом быстрее
      const lift = Math.min(1, p * 4) * 0.7;      // нос чуть приподнимается на старте
      go.style.transform = `translateX(${x.toFixed(1)}px) rotate(${lift.toFixed(2)}deg)`;
      go.style.opacity = p > 0.7 ? String(Math.max(0, 1 - (p - 0.7) / 0.3)) : '';
      const deg = (x / (w / 420)) / (2 * Math.PI * 33) * 360; // колёса катятся без проскальзывания
      rolls.forEach((r) => { r.style.transform = `rotate(${deg.toFixed(1)}deg)`; });
    };
    // машина не дёргается вслед за пальцем, а мягко догоняет нужное положение
    // скорость догоняния одинакова на экранах 60 и 120 Гц: ~1 с до места
    const loop = (now) => {
      const dt = prev ? Math.min(100, now - prev) : 16.7;
      prev = now;
      cur += (target - cur) * (1 - Math.pow(0.93, dt / 16.7));
      if (Math.abs(target - cur) < 0.0008) cur = target;
      paint(cur);
      raf = cur !== target ? requestAnimationFrame(loop) : 0;
      if (!raf) prev = 0;
    };
    const update = () => {
      target = Math.min(1, Math.max(0, (window.scrollY - from) / len));
      if (!raf && target !== cur) raf = requestAnimationFrame(loop);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', () => { measure(); update(); });
    measure(); update();
  })();

  /* ---------- Форма «Не нашли? Подберём» ---------- */
  const pickForm = $('#pickForm');
  function fillPickBodies() {
    [...pickForm.body.options].forEach((o) => { if (o.value && t().bodyOne[o.value]) o.textContent = t().bodyOne[o.value]; });
  }
  fillPickBodies();
  pickForm.budget.addEventListener('input', () => {
    const d = digits(pickForm.budget.value).slice(0, 11);
    pickForm.budget.value = d ? Number(d).toLocaleString('ru-RU').replace(/\s/g, ' ') : '';
  });
  const wishOk = () => {
    const ok = pickForm.wish.value.trim().length >= 2;
    pickForm.wish.closest('.field').classList.toggle('is-bad', !ok);
    pickForm.wish.setAttribute('aria-invalid', String(!ok));
    return ok;
  };
  pickForm.wish.addEventListener('input', () => { if (pickForm.wish.closest('.field').classList.contains('is-bad')) wishOk(); });
  pickForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!wishOk()) { pickForm.wish.focus(); return; }
    const b = pickForm.body.value;
    const url = waUrl(t().waPick({ wish: pickForm.wish.value.trim(), budget: pickForm.budget.value, body: b ? t().bodyOne[b] : '' }));
    $('.form__ok', pickForm).hidden = false;
    window.open(url, '_blank', 'noopener');
  });
  // из пустого каталога: переносим в форму то, что человек уже выбрал в фильтрах
  function goToPick() {
    const wish = [fBrand !== 'all' ? fBrand : '', query.trim()].filter(Boolean).join(' ');
    if (wish && !pickForm.wish.value) pickForm.wish.value = wish;
    if (fBody !== 'all') pickForm.body.value = fBody;
    const cap = { p1: 18e6, p2: 25e6 }[fPrice];
    if (cap && !pickForm.budget.value) pickForm.budget.value = cap.toLocaleString('ru-RU').replace(/\s/g, ' ');
    goTo('pickReq');
    setTimeout(() => pickForm.wish.focus({ preventScroll: true }), 1300);
  }

  /* ---------- Нижняя панель на телефоне ---------- */
  const bar = $('#mbar');
  const phoneDigits = digits(CFG.phone);
  if (phoneDigits.length >= 10) {
    const tel = 'tel:+' + (phoneDigits.length === 10 ? '7' + phoneDigits : phoneDigits);
    $('#callBtn').href = tel;
    $('#phoneLink').href = tel;
    $('#phoneLink').textContent = CFG.phone;
    $('#phoneRow').hidden = false;
  } else $('#callBtn').hidden = true;
  let contactsSeen = false;
  if (io) new IntersectionObserver((en) => { contactsSeen = en[0].isIntersecting; updateBar(); }, { threshold: 0.15 }).observe($('#contacts'));
  // панель появляется, когда первый экран с его кнопками уехал вверх, и прячется у контактов и в окне машины
  function updateBar() {
    const show = window.scrollY > window.innerHeight * 0.6 && !contactsSeen && modal.hidden && cmpEl.hidden && !nav.classList.contains('is-open');
    bar.classList.toggle('is-shown', show);
  }

  /* ---------- Карта и ссылки 2ГИС ---------- */
  const m = CFG.map || {};
  if (m.lat && m.lon) {
    const box = $('#map'), at = [m.lat, m.lon];
    // запасной вариант: обычная карта OpenStreetMap со стандартной меткой
    const plain = () => {
      const dx = 0.006, dy = 0.0032, f = document.createElement('iframe');
      f.title = 'Neo Motors'; f.tabIndex = -1;
      f.src = `https://www.openstreetmap.org/export/embed.html?bbox=${m.lon - dx},${m.lat - dy},${m.lon + dx},${m.lat + dy}&layer=mapnik&marker=${m.lat},${m.lon}`;
      box.replaceChildren(f);
    };
    const add = (tag, o) => new Promise((ok, no) => document.head.appendChild(Object.assign(document.createElement(tag), o, { crossOrigin: 'anonymous', onload: ok, onerror: no })));
    const base = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
    const build = () => Promise.all([
      add('link', { rel: 'stylesheet', href: base + '.css', integrity: 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H' }),
      add('script', { src: base + '.js', integrity: 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH' }),
    ]).then(() => {
      const L = window.L, touch = window.matchMedia('(pointer: coarse)').matches;
      // на телефоне карта не перехватывает прокрутку страницы пальцем: двигают её двумя
      const map = L.map(box, { center: at, zoom: 16, scrollWheelZoom: false, dragging: !touch, attributionControl: false });
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
      const pin = $('#mapPin').content.firstElementChild.cloneNode(true);
      pin.href = $('#gisRoute').href;
      L.marker(at, { icon: L.divIcon({ className: 'pin-box', html: pin, iconSize: [0, 0] }), keyboard: false, interactive: false }).addTo(map);
      new ResizeObserver(() => { map.invalidateSize({ pan: false }); map.setView(at, map.getZoom(), { animate: false }); }).observe(box);
    }).catch(plain);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); build(); } }, { rootMargin: '600px' });
      io.observe(box);
    } else build();
  }
  if (CFG.gis) {
    ['#heroRating', '#rating'].forEach((sel) => { if ($(sel)) $(sel).href = CFG.gis + '/tab/reviews'; });
    const id = (CFG.gis.match(/firm\/(\d+)/) || [])[1];
    $('#gisRoute').href = id && m.lat ? `https://2gis.kz/astana/directions/points/%7C${m.lon}%2C${m.lat}%3B${id}` : CFG.gis;
  }

  /* ---------- Запуск ---------- */
  applyLang();
  renderTerms();
  calc(false);
  evCalc();
  studioSync();
  onScrollHeader();
  window.addEventListener('scroll', () => { onScrollHeader(); updateBar(); }, { passive: true });
  renderBrands();
  renderFavBtn();
  updateBar();
  const winHash = /^#(wrap|credit)$/.exec(location.hash);
  if (winHash) { try { history.replaceState({ win: winHash[1], first: true }, ''); } catch (e) {} showWin(winHash[1]); }
  syncCmp();
  openFromUrl();

  /* машина на первом экране: один раз приезжает справа, дальше её положение зависит только от прокрутки —
     вниз уезжает влево, вверх возвращается тем же путём, как бы резко ни листали */
  (() => {
    const car = document.getElementById('hcar');
    if (!car) return;
    const heroPaint = '#4a4f55';
    let c3 = null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      car.classList.add('is-in');
      load3d().then((m) => m.createCar(car, { color: heroPaint, yaw: 0.6 }).face()).catch(() => {});
      return;
    }
    const wide = window.matchMedia('(min-width: 60.01rem)');
    const wheels = $$('.hcar__w', car);
    let pos = 0, vel = 0, raf = 0, last = 0, begun = false; // pos: 0 — на месте, 1 — уехала за левый край
    const spot = () => { let x = 0, y = 0; for (let e = car; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
    const target = () => {
      const end = Math.max(160, spot().y + car.offsetHeight * (wide.matches ? 0.8 : 0.45) - header.offsetHeight); // уехала, пока её место ещё видно
      return Math.min(1, Math.max(0, (window.scrollY - 24) / (end - 24)));
    };
    const place = () => {
      const w = car.offsetWidth, x = Math.pow(pos, 1.35) * (spot().x + w * 1.2); // трогается мягко
      car.style.translate = pos ? `${-x}px 0` : '';
      const metres = x * 6.2 / (w * 1.18);
      if (c3) c3.follow(Math.min(1, pos * 2.2), metres);
      else wheels.forEach((g) => { g.style.rotate = `${-metres / 0.36}rad`; });
    };
    const follow = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      // Машина «с весом»: мягко трогается, мягко останавливается и не едет быстрее 0,4 пути в секунду, как бы резко ни листали
      const LAG = 0.75, TOP = 0.4, to = target(), w = 2 / LAG, q = 1 / (1 + w * dt + 0.48 * (w * dt) ** 2 + 0.235 * (w * dt) ** 3);
      const d = Math.min(TOP * LAG, Math.max(-TOP * LAG, pos - to)), g = (vel + w * d) * dt, was = pos;
      vel = (vel - w * g) * q; pos = pos - d + (d + g) * q;
      if ((to - was) * (pos - to) > 0 || (Math.abs(to - pos) < 0.0006 && Math.abs(vel) < 0.004)) { pos = to; vel = 0; }
      place();
      raf = pos === to ? 0 : requestAnimationFrame(follow);
    };
    const onScroll = () => { if (begun && !raf) { last = performance.now(); raf = requestAnimationFrame(follow); } };
    const begin = () => {
      if (begun) return;
      begun = true;
      pos = target();
      car.classList.add('is-in');
      if (pos > 0.05) { // страницу уже прокрутили — приезд справа не нужен, машина ждёт там, где должна быть
        car.classList.add('is-still');
        if (c3) c3.face();
      } else if (c3) c3.driveIn(3400);
      place();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
    };
    const start = () => {
      // ждём 3D не дольше 2,5 с; опоздала — приедет рисунок, 3D сменит его, когда машина за краем экрана
      setTimeout(begin, 2500);
      load3d().then((m) => {
        const make = () => { c3 = m.createCar(car, { color: heroPaint, yaw: 0.6, onLost: () => { c3 = null; place(); } }); };
        if (!begun) { make(); return; }
        const swap = () => { if (pos < 1) return; window.removeEventListener('scroll', swap); make(); c3.face(); place(); };
        window.addEventListener('scroll', swap, { passive: true });
        swap();
      }).catch(() => {}).then(begin);
    };
    const go = () => {
      if (document.documentElement.classList.contains('ra-locked')) document.addEventListener('nm:unlock', () => setTimeout(start, 300), { once: true });
      else start();
    };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  })();
})();
