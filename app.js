/* 오늘의 특가 — renders data/deals.json into the card list */
(() => {
  'use strict';

  const DATA_URL = 'data/deals.json';
  const DEFAULT_IMAGE = 'assets/products/placeholder.webp';
  const TABS = ['all', 'deal', 'recommend'];

  const mainEl = document.getElementById('main');
  const todayEl = document.getElementById('today');
  const todayDateEl = document.getElementById('today-date');
  const listEl = document.getElementById('deal-list');
  const pastEl = document.getElementById('past');
  const pastListEl = document.getElementById('past-list');
  const essentialsEl = document.getElementById('essentials');
  const essentialsListEl = document.getElementById('essentials-list');
  const seasonalEl = document.getElementById('seasonal');
  const seasonalListEl = document.getElementById('seasonal-list');
  const seasonalEmojiEl = document.getElementById('seasonal-emoji');
  const seasonalTitleEl = document.getElementById('seasonal-title-text');
  const seasonalSubEl = document.getElementById('seasonal-sub');
  const techEl = document.getElementById('tech');
  const techListEl = document.getElementById('tech-list');
  const techEmojiEl = document.getElementById('tech-emoji');
  const techTitleEl = document.getElementById('tech-title-text');
  const techSubEl = document.getElementById('tech-sub');
  const updatedEl = document.getElementById('updated-at');
  const noticeEl = document.querySelector('.notice');
  const tabButtons = Array.from(document.querySelectorAll('.tab[role="tab"]'));
  const searchInputEl = document.getElementById('search-input');
  const searchClearEl = document.getElementById('search-clear');
  const jumpEl = document.getElementById('essentials-jump');

  let todayEmptyEl = null;
  let pastEmptyEl = null;
  let searchEmptyEl = null;

  // todayItems = items whose type is "deal" and date is today (Asia/Seoul);
  // pastItems = everything else in items (yesterday's deals + recommend items).
  const state = {
    items: [], todayItems: [], pastItems: [], todayKST: '',
    essentials: [], seasonal: [], seasonalEmpty: '', tech: [], techEmpty: '',
    tab: 'all', loaded: false, query: '',
  };

  // Placeholder chips shown while `essentials` is still empty (before widget codes arrive).
  const ESSENTIAL_PLACEHOLDERS = [
    { emoji: '💧', label: '생수' },
    { emoji: '🧻', label: '롤화장지' },
    { emoji: '🧴', label: '캡형 물티슈' },
    { emoji: '🧺', label: '세탁세제' },
  ];

  const EMPTY_ART =
    '<svg class="empty-art" viewBox="0 0 120 120" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="60" cy="60" r="56" fill="#FCEDE7"/>' +
      '<g transform="rotate(-10 60 60)">' +
        '<rect x="34" y="22" width="52" height="74" rx="16" fill="#EE7255"/>' +
        '<circle cx="60" cy="36" r="4.5" fill="#FCEDE7"/>' +
        '<circle cx="60" cy="62" r="16" fill="#FCEBE4"/>' +
        '<path d="M60 62V52" stroke="#E05E40" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M60 62l-6.5 6.5" stroke="#E05E40" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle cx="60" cy="62" r="2.4" fill="#E05E40"/>' +
      '</g>' +
      '<path d="M100 22l2.4 6.1 6.1 2.4-6.1 2.4-2.4 6.1-2.4-6.1-6.1-2.4 6.1-2.4z" fill="#E7B24A"/>' +
    '</svg>';

  init();

  function init() {
    state.tab = readTabFromHash();
    syncTabs();
    bindTabs();
    bindSearch();
    buildSearchEmpty();
    loadDeals();
  }

  /* ---------- Search (number or keyword) ---------- */
  function bindSearch() {
    if (!searchInputEl) return;
    searchInputEl.addEventListener('input', () => {
      state.query = searchInputEl.value;
      syncClear();
      applyFilters();
    });
    searchInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && searchInputEl.value) {
        e.preventDefault();
        clearSearch();
      }
    });
    if (searchClearEl) {
      searchClearEl.addEventListener('click', clearSearch);
    }
    if (jumpEl) {
      jumpEl.addEventListener('click', (e) => {
        e.preventDefault();
        if (!essentialsEl || essentialsEl.hidden) return;
        essentialsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const heading = essentialsEl.querySelector('.essentials-title');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      });
    }
  }

  function clearSearch() {
    if (!searchInputEl) return;
    searchInputEl.value = '';
    state.query = '';
    syncClear();
    applyFilters();
    searchInputEl.focus();
  }

  function syncClear() {
    if (searchClearEl) searchClearEl.hidden = !searchInputEl.value;
  }

  // "1", "01", "001", "#1", "#001" and "# 001" all normalize to "001" (3-digit card code).
  function normalizeCodeQuery(raw) {
    const s = String(raw || '').trim().replace(/^#+/, '').replace(/\s+/g, '');
    return /^\d{1,3}$/.test(s) ? s.padStart(3, '0') : null;
  }

  function normalizeCode(code) {
    if (typeof code === 'number' && isFinite(code)) code = String(code);
    if (typeof code !== 'string') return '';
    const s = code.trim();
    return /^\d{1,3}$/.test(s) ? s.padStart(3, '0') : s;
  }

  function buildSearchText(it) {
    const tags = Array.isArray(it.tags) ? it.tags.join(' ') : (typeof it.tags === 'string' ? it.tags : '');
    return [it.name, it.title, it.category, tags]
      .filter((v) => typeof v === 'string' && v.trim())
      .join(' ')
      .toLowerCase();
  }

  function cardMatches(card, q, codeQuery) {
    if (!q) return true;
    // A number query ("6", "016", "#022" …) is a code lookup only, so "6"
    // finds #006 without also matching "600g" in another card's name.
    if (codeQuery !== null) return card.dataset.code === codeQuery;
    return (card.dataset.search || '').indexOf(q) !== -1;
  }

  // Filtering only toggles the hidden attribute on existing card nodes, so
  // Coupang widget iframes are never removed or re-requested.
  function applyFilters() {
    if (!state.loaded) return;
    const q = state.query.trim().toLowerCase();
    const codeQuery = normalizeCodeQuery(q);
    const searching = Boolean(q);

    // With a query, every section is searched regardless of tab so a hit in
    // any section (#033 in 오늘 특가, #001 in 추천템·지난 특가, #006 in 생필품 …)
    // is never reported as "검색 결과가 없어요". Without a query the tabs pick
    // the top sections: 전체 = both, 오늘 특가 = today only, 추천템 = past only;
    // the fixed sections below (생필품 · 계절템 · 가전·IT) show in every tab.
    const todayTabOk = searching || state.tab === 'all' || state.tab === 'deal';
    const pastTabOk = searching || state.tab === 'all' || state.tab === 'recommend';

    let todayVisible = 0;
    Array.from(listEl.querySelectorAll('.card')).forEach((card) => {
      const show = todayTabOk && cardMatches(card, q, codeQuery);
      card.hidden = !show;
      if (show) todayVisible += 1;
    });

    let pastVisible = 0;
    if (pastListEl) {
      Array.from(pastListEl.querySelectorAll('.card')).forEach((card) => {
        const show = pastTabOk && cardMatches(card, q, codeQuery);
        card.hidden = !show;
        if (show) pastVisible += 1;
      });
    }

    let essVisible = 0;
    if (essentialsEl && essentialsListEl) {
      const cards = Array.from(essentialsListEl.querySelectorAll('.card'));
      cards.forEach((card) => {
        const show = cardMatches(card, q, codeQuery);
        card.hidden = !show;
        if (show) essVisible += 1;
      });
      if (cards.length > 0) essentialsEl.hidden = essVisible === 0;
      else essentialsEl.hidden = Boolean(q);
    }

    let seaVisible = 0;
    if (seasonalEl && seasonalListEl) {
      const cards = Array.from(seasonalListEl.querySelectorAll('.card'));
      cards.forEach((card) => {
        const show = cardMatches(card, q, codeQuery);
        card.hidden = !show;
        if (show) seaVisible += 1;
      });
      if (cards.length > 0) seasonalEl.hidden = seaVisible === 0;
      else seasonalEl.hidden = Boolean(q);
    }

    let techVisible = 0;
    if (techEl && techListEl) {
      const cards = Array.from(techListEl.querySelectorAll('.card'));
      cards.forEach((card) => {
        const show = cardMatches(card, q, codeQuery);
        card.hidden = !show;
        if (show) techVisible += 1;
      });
      if (cards.length > 0) techEl.hidden = techVisible === 0;
      else techEl.hidden = Boolean(q);
    }

    // "검색 결과가 없어요" only when no section has a match. While searching,
    // sections without a match (including the today header) are hidden so the
    // matching card sits right under the search bar.
    if (searching) {
      const totalVisible = todayVisible + pastVisible + essVisible + seaVisible + techVisible;
      if (todayEl) todayEl.hidden = todayVisible === 0;
      if (pastEl) pastEl.hidden = pastVisible === 0;
      if (todayEmptyEl) todayEmptyEl.hidden = true;
      if (pastEmptyEl) pastEmptyEl.hidden = true;
      if (searchEmptyEl) searchEmptyEl.hidden = totalVisible > 0;
    } else {
      if (searchEmptyEl) searchEmptyEl.hidden = true;
      const showToday = todayTabOk;
      if (todayEl) todayEl.hidden = !showToday;
      if (todayEmptyEl) todayEmptyEl.hidden = !showToday || todayVisible > 0;
      const hasPast = state.pastItems.length > 0;
      if (pastEl) pastEl.hidden = !pastTabOk || (state.tab === 'all' && !hasPast);
      if (pastEmptyEl) pastEmptyEl.hidden = pastVisible > 0;
    }

    if (jumpEl) jumpEl.hidden = !essentialsEl || essentialsEl.hidden;
  }

  function setEmptyCopy(el, title, sub) {
    const t = el.querySelector('.empty-title');
    const s = el.querySelector('.empty-sub');
    if (t) t.textContent = title;
    if (s) s.textContent = sub;
  }

  function settleLists() {
    window.setTimeout(() => {
      listEl.classList.add('settled');
      if (pastListEl) pastListEl.classList.add('settled');
      if (essentialsListEl) essentialsListEl.classList.add('settled');
      if (seasonalListEl) seasonalListEl.classList.add('settled');
      if (techListEl) techListEl.classList.add('settled');
    }, 1200);
  }

  /* ---------- Tabs ---------- */
  function readTabFromHash() {
    const h = location.hash.replace(/^#/, '');
    return TABS.includes(h) ? h : 'all';
  }

  function bindTabs() {
    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
      btn.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        let next = idx;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabButtons.length;
        if (e.key === 'ArrowLeft') next = (idx - 1 + tabButtons.length) % tabButtons.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = tabButtons.length - 1;
        tabButtons[next].focus();
        setTab(tabButtons[next].dataset.tab);
      });
    });
    window.addEventListener('hashchange', () => {
      const t = readTabFromHash();
      if (t !== state.tab) {
        state.tab = t;
        syncTabs();
        if (state.loaded) applyFilters();
      }
    });
  }

  function setTab(tab) {
    if (!TABS.includes(tab) || tab === state.tab) return;
    state.tab = tab;
    syncTabs();
    const base = location.pathname + location.search;
    history.replaceState(null, '', tab === 'all' ? base : base + '#' + tab);
    if (state.loaded) applyFilters();
  }

  function syncTabs() {
    tabButtons.forEach((btn) => {
      const selected = btn.dataset.tab === state.tab;
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    listEl.setAttribute('aria-labelledby', 'tab-' + state.tab);
  }

  /* ---------- Data ---------- */
  // Today's date in Asia/Seoul as YYYY-MM-DD — the key for the top "오늘 특가" area.
  function todayKST() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
    return get('year') + '-' + get('month') + '-' + get('day');
  }

  function todayKSTLabel() {
    try {
      return new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short',
      }).format(new Date());
    } catch (err) {
      return '';
    }
  }

  async function loadDeals() {
    showSkeletons();
    try {
      const res = await fetch(DATA_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      applyData(data);
      state.loaded = true;
      listEl.removeAttribute('aria-busy');
      renderList();
      renderPast();
      renderEssentials();
      renderSeasonal();
      renderTech();
      applyFilters();
      settleLists();
    } catch (err) {
      console.warn('deals load failed:', err);
      listEl.removeAttribute('aria-busy');
      showError();
    }
  }

  function applyData(data) {
    const today = todayKST();
    state.todayKST = today;
    if (todayDateEl) todayDateEl.textContent = todayKSTLabel();

    const raw = Array.isArray(data && data.items) ? data.items : [];
    state.items = raw
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it, i) => normalizeItem(it, i, today));
    // 안 1: only type "deal" with date === today (KST) goes to the top list;
    // yesterday's deals and recommend items go to the ⭐ 추천템 · 지난 특가 section,
    // keeping their original order (#001 → #005).
    state.todayItems = state.items.filter((it) => it.isTodayDeal);
    state.pastItems = state.items.filter((it) => !it.isTodayDeal);

    const rawEssentials = Array.isArray(data && data.essentials) ? data.essentials : [];
    state.essentials = rawEssentials
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it, i) => normalizeEssential(it, i));

    const rawSeasonal = Array.isArray(data && data.seasonal) ? data.seasonal : [];
    state.seasonal = rawSeasonal
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it, i) => normalizeSeasonal(it, i));
    applySeasonalCopy(data);

    const rawTech = Array.isArray(data && data.tech) ? data.tech : [];
    state.tech = rawTech
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it, i) => normalizeTech(it, i));
    applyTechCopy(data);

    const updatedAt = data && typeof data.updated_at === 'string' ? data.updated_at : '';
    updateUpdatedLabel(updatedAt);

    if (data && typeof data.disclosure === 'string' && data.disclosure.trim()) {
      noticeEl.textContent = data.disclosure.trim();
    }
  }

  function normalizeItem(it, index, today) {
    const type = it.type === 'deal' ? 'deal' : 'recommend';
    const isTodayDeal = type === 'deal' && typeof it.date === 'string' && it.date.trim() === (today || '');
    const price = typeof it.price === 'number'
      ? it.price.toLocaleString('ko-KR') + '원'
      : (typeof it.price === 'string' ? it.price.trim() : '');
    const defaultBadge = type === 'deal' ? (isTodayDeal ? '오늘 특가' : '지난 특가') : '추천템';
    return {
      id: typeof it.id === 'string' && it.id ? it.id : 'item-' + index,
      code: normalizeCode(it.code),
      search: buildSearchText(it),
      type,
      isTodayDeal,
      name: it.name.trim(),
      price,
      note: typeof it.price_note === 'string' ? it.price_note.trim() : '',
      badge: typeof it.badge === 'string' && it.badge.trim()
        ? it.badge.trim()
        : defaultBadge,
      image: typeof it.image === 'string' && it.image.trim() ? it.image.trim() : DEFAULT_IMAGE,
      link: pickLink(it),
      widget: pickWidget(it),
    };
  }

  function normalizeEssential(it, index) {
    const base = normalizeItem(it, index);
    base.id = typeof it.id === 'string' && it.id ? it.id : 'essential-' + index;
    base.type = 'essential';
    base.badge = typeof it.badge === 'string' && it.badge.trim() ? it.badge.trim() : '생필품';
    return base;
  }

  function normalizeSeasonal(it, index) {
    const base = normalizeItem(it, index);
    base.id = typeof it.id === 'string' && it.id ? it.id : 'seasonal-' + index;
    base.type = 'seasonal';
    base.badge = typeof it.badge === 'string' && it.badge.trim() ? it.badge.trim() : '계절템';
    return base;
  }

  function normalizeTech(it, index) {
    const base = normalizeItem(it, index);
    base.id = typeof it.id === 'string' && it.id ? it.id : 'tech-' + index;
    base.type = 'tech';
    base.badge = typeof it.badge === 'string' && it.badge.trim() ? it.badge.trim() : '가전·IT';
    return base;
  }

  // Title/subtitle/emoji are data-driven so the section can be re-themed per season.
  function applySeasonalCopy(data) {
    const text = (key) => (data && typeof data[key] === 'string' ? data[key].trim() : '');
    const title = text('seasonal_title');
    if (seasonalTitleEl && title) seasonalTitleEl.textContent = title;
    const emoji = text('seasonal_emoji');
    if (seasonalEmojiEl && emoji) seasonalEmojiEl.textContent = emoji;
    const sub = text('seasonal_subtitle');
    if (seasonalSubEl) {
      if (sub) seasonalSubEl.textContent = sub;
      seasonalSubEl.hidden = !sub;
    }
    state.seasonalEmpty = text('seasonal_empty');
  }

  // Title/subtitle/emoji for the electronics/IT section are data-driven too.
  function applyTechCopy(data) {
    const text = (key) => (data && typeof data[key] === 'string' ? data[key].trim() : '');
    const title = text('tech_title');
    if (techTitleEl && title) techTitleEl.textContent = title;
    const emoji = text('tech_emoji');
    if (techEmojiEl && emoji) techEmojiEl.textContent = emoji;
    const sub = text('tech_subtitle');
    if (techSubEl) {
      if (sub) techSubEl.textContent = sub;
      techSubEl.hidden = !sub;
    }
    state.techEmpty = text('tech_empty');
  }

  // Official Coupang Partners widget URL (optional). Only http(s) URLs are accepted.
  function pickWidget(it) {
    const v = typeof it.widget_url === 'string' ? it.widget_url.trim() : '';
    return /^https?:\/\//i.test(v) ? v : '';
  }

  // affiliate_url wins when present; otherwise url. Only http(s) links are accepted.
  function pickLink(it) {
    for (const key of ['affiliate_url', 'url']) {
      const v = typeof it[key] === 'string' ? it[key].trim() : '';
      if (/^https?:\/\//i.test(v)) return v;
    }
    return '';
  }

  function updateUpdatedLabel(iso) {
    const dt = iso ? new Date(iso) : null;
    if (!dt || isNaN(dt.getTime())) {
      updatedEl.textContent = '–';
      updatedEl.removeAttribute('datetime');
      return;
    }
    const parts = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(dt);
    const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
    updatedEl.dateTime = dt.toISOString();
    updatedEl.textContent = get('year') + '.' + get('month') + '.' + get('day') + ' ' + get('hour') + ':' + get('minute');
  }

  /* ---------- Render ---------- */
  // Top main area: 오늘 특가 only (#033~#036 on 2027-01-01).
  function renderList() {
    listEl.textContent = '';
    const frag = document.createDocumentFragment();
    state.todayItems.forEach((it, i) => frag.appendChild(renderCard(it, i, { nameTag: 'h3' })));
    todayEmptyEl = emptyBox('새 특가 준비 중이에요', '새 특가가 올라오면 이곳에 바로 보여 드릴게요.');
    if (state.todayItems.length === 0 && state.pastItems.length === 0) {
      setEmptyCopy(todayEmptyEl, '아직 올라온 상품이 없어요', '곧 새로운 특가와 추천템이 올라와요.');
    }
    todayEmptyEl.hidden = true;
    frag.appendChild(todayEmptyEl);
    listEl.appendChild(frag);
  }

  /* ---------- Past (⭐ 추천템 · 지난 특가) ---------- */
  // Everything in `items` that is not today's deal: yesterday's deals (#001·#002)
  // and recommend items (#003~#005), in their original order.
  function renderPast() {
    if (!pastEl || !pastListEl) return;
    pastListEl.textContent = '';
    state.pastItems.forEach((it, i) => {
      pastListEl.appendChild(renderCard(it, i, { cls: 'card-past', nameTag: 'h3' }));
    });
    pastEmptyEl = emptyBox('추천템을 준비하고 있어요', '좋은 상품이 준비되면 이곳에 보여 드릴게요.');
    pastEmptyEl.hidden = true;
    pastListEl.appendChild(pastEmptyEl);
  }

  /* ---------- Essentials (같이 담기 좋은 생필품) ---------- */
  // Rendered once after data loads so switching tabs never reloads the widget iframes.
  function renderEssentials() {
    if (!essentialsEl || !essentialsListEl) return;
    essentialsEl.hidden = false;
    essentialsListEl.textContent = '';
    if (state.essentials.length === 0) {
      essentialsListEl.appendChild(renderEssentialsEmpty());
      return;
    }
    const frag = document.createDocumentFragment();
    state.essentials.forEach((it, i) => frag.appendChild(renderCard(it, i, { cls: 'card-essentials', nameTag: 'h3' })));
    essentialsListEl.appendChild(frag);
  }

  /* ---------- Seasonal (계절 상품) ---------- */
  // Same card component as the main list / essentials; rendered once so search and tab
  // switches only toggle `hidden` and never rebuild widget iframes.
  function renderSeasonal() {
    if (!seasonalEl || !seasonalListEl) return;
    seasonalEl.hidden = false;
    seasonalListEl.textContent = '';
    if (state.seasonal.length === 0) {
      seasonalListEl.appendChild(renderSeasonalEmpty());
      return;
    }
    const frag = document.createDocumentFragment();
    state.seasonal.forEach((it, i) => frag.appendChild(renderCard(it, i, { cls: 'card-seasonal', nameTag: 'h3' })));
    seasonalListEl.appendChild(frag);
  }

  function renderSeasonalEmpty() {
    const line = document.createElement('p');
    line.className = 'seasonal-empty';
    line.textContent = state.seasonalEmpty || '계절 상품 준비 중이에요';
    return line;
  }

  /* ---------- Tech (가전·IT 특가) ---------- */
  // Same card component as seasonal; rendered once so search/tab switches only toggle
  // `hidden` and never rebuild widget iframes.
  function renderTech() {
    if (!techEl || !techListEl) return;
    techEl.hidden = false;
    techListEl.textContent = '';
    if (state.tech.length === 0) {
      techListEl.appendChild(renderTechEmpty());
      return;
    }
    const frag = document.createDocumentFragment();
    state.tech.forEach((it, i) => frag.appendChild(renderCard(it, i, { cls: 'card-tech', nameTag: 'h3' })));
    techListEl.appendChild(frag);
  }

  function renderTechEmpty() {
    const line = document.createElement('p');
    line.className = 'seasonal-empty tech-empty';
    line.textContent = state.techEmpty || '가전·IT 특가 준비 중이에요';
    return line;
  }

  function renderEssentialsEmpty() {
    const box = document.createElement('div');
    box.className = 'essentials-empty';

    const chips = document.createElement('ul');
    chips.className = 'essentials-chips';
    chips.setAttribute('aria-label', '곧 채워질 생필품');
    ESSENTIAL_PLACEHOLDERS.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'essentials-chip';
      const emoji = document.createElement('span');
      emoji.className = 'essentials-chip-emoji';
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = p.emoji;
      li.appendChild(emoji);
      li.appendChild(document.createTextNode(p.label));
      chips.appendChild(li);
    });
    box.appendChild(chips);

    const note = document.createElement('p');
    note.className = 'essentials-note';
    const status = document.createElement('span');
    status.className = 'essentials-status';
    status.textContent = '준비 중';
    note.appendChild(status);
    note.appendChild(document.createTextNode('자주 떨어지는 생필품 베스트 4종을 곧 채워 둘게요'));
    box.appendChild(note);
    return box;
  }

  function renderCard(it, index, opts) {
    const options = opts || {};
    const card = document.createElement('article');
    card.className = 'card' + (it.widget ? ' card-widget' : '') + (options.cls ? ' ' + options.cls : '');
    card.dataset.type = it.type;
    card.dataset.id = it.id;
    card.dataset.code = it.code || '';
    card.dataset.search = it.search || (it.name || '').toLowerCase();
    card.style.setProperty('--i', String(Math.min(index, 8)));

    card.appendChild(it.widget ? renderWidget(it) : renderThumb(it));

    // body
    const body = document.createElement('div');
    body.className = 'card-body';

    if (it.widget) {
      // No thumbnail overlay on widget cards, so the badge sits inline above the name.
      const flags = document.createElement('div');
      flags.className = 'flags';
      const badge = document.createElement('span');
      badge.className = badgeClass(it) + ' badge-inline';
      badge.textContent = it.badge;
      flags.appendChild(badge);
      if (it.code) flags.appendChild(codePill(it.code));
      body.appendChild(flags);
    }

    const name = document.createElement(options.nameTag || 'h2');
    name.className = 'name';
    name.textContent = it.name;
    body.appendChild(name);

    if (it.price) {
      const price = document.createElement('p');
      price.className = 'price';
      price.textContent = it.price;
      body.appendChild(price);
    }
    if (it.note) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = it.note;
      body.appendChild(note);
    }

    if (it.widget) {
      // The official widget carries the live photo and affiliate link; the
      // baseline price above is shown for reference and can change.
      const hint = document.createElement('p');
      hint.className = 'widget-hint';
      hint.textContent = '위젯 탭하면 쿠팡 이동 · 변동 가능';
      body.appendChild(hint);
      card.appendChild(body);
      return card;
    }

    if (it.link) {
      const buy = document.createElement('a');
      buy.className = 'buy';
      buy.href = it.link;
      buy.target = '_blank';
      buy.rel = 'sponsored noopener noreferrer';
      buy.setAttribute('aria-label', it.name + ' 보러 가기 (새 창)');
      buy.appendChild(document.createTextNode('보러 가기'));
      const arrow = document.createElement('span');
      arrow.className = 'arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '→';
      buy.appendChild(arrow);
      body.appendChild(buy);
    } else {
      const soon = document.createElement('span');
      soon.className = 'buy';
      soon.setAttribute('aria-disabled', 'true');
      soon.textContent = '준비 중';
      body.appendChild(soon);
    }

    card.appendChild(body);
    return card;
  }

  function renderThumb(it) {
    const thumb = document.createElement(it.link ? 'a' : 'div');
    thumb.className = 'thumb';
    if (it.link) {
      thumb.href = it.link;
      thumb.target = '_blank';
      thumb.rel = 'sponsored noopener noreferrer';
      thumb.tabIndex = -1;
      thumb.setAttribute('aria-hidden', 'true');
    }
    const img = document.createElement('img');
    img.src = it.image;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 800;
    img.height = 800;
    img.addEventListener('error', () => {
      if (img.src.indexOf(DEFAULT_IMAGE) === -1) img.src = DEFAULT_IMAGE;
    });
    thumb.appendChild(img);

    const badge = document.createElement('span');
    badge.className = badgeClass(it);
    badge.textContent = it.badge;
    thumb.appendChild(badge);

    if (it.code) thumb.appendChild(codePill(it.code));
    return thumb;
  }

  function badgeClass(it) {
    if (it.type === 'deal') return it.isTodayDeal ? 'badge badge-deal' : 'badge badge-past';
    if (it.type === 'seasonal') return 'badge badge-seasonal';
    if (it.type === 'tech') return 'badge badge-tech';
    return 'badge';
  }

  function codePill(code) {
    const pill = document.createElement('span');
    pill.className = 'code-pill';
    pill.textContent = '#' + code;
    pill.setAttribute('aria-label', '상품 번호 ' + code + '번');
    return pill;
  }

  function renderWidget(it) {
    const stage = document.createElement('div');
    stage.className = 'widget-stage';

    const iframe = document.createElement('iframe');
    iframe.src = it.widget;
    iframe.width = '120';
    iframe.height = '240';
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('referrerpolicy', 'unsafe-url');
    iframe.setAttribute('loading', 'lazy');
    iframe.title = it.name + ' 쿠팡 파트너스 공식 상품 위젯';
    stage.appendChild(iframe);
    return stage;
  }

  function emptyBox(title, sub) {
    const wrap = document.createElement('div');
    wrap.className = 'empty';
    wrap.innerHTML = EMPTY_ART;
    const t = document.createElement('p');
    t.className = 'empty-title';
    t.textContent = title;
    const s = document.createElement('p');
    s.className = 'empty-sub';
    s.textContent = sub;
    wrap.appendChild(t);
    wrap.appendChild(s);
    return wrap;
  }

  // Single "검색 결과가 없어요" notice, placed right under the tabs so it is
  // visible even when every section (including the today header) is hidden.
  function buildSearchEmpty() {
    if (searchEmptyEl || !mainEl) return;
    searchEmptyEl = emptyBox('검색 결과가 없어요', '다른 번호나 상품명으로 찾아보세요.');
    searchEmptyEl.classList.add('search-empty');
    searchEmptyEl.hidden = true;
    mainEl.insertBefore(searchEmptyEl, mainEl.firstChild);
  }

  function showSkeletons() {
    listEl.setAttribute('aria-busy', 'true');
    listEl.textContent = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 3; i++) {
      const sk = document.createElement('div');
      sk.className = 'sk';
      sk.setAttribute('aria-hidden', 'true');
      sk.innerHTML =
        '<div class="sk-thumb"></div>' +
        '<div class="sk-body">' +
          '<div class="sk-line" style="width:82%"></div>' +
          '<div class="sk-line" style="width:48%"></div>' +
          '<div class="sk-line" style="width:64%"></div>' +
          '<div class="sk-line sk-btn"></div>' +
        '</div>';
      frag.appendChild(sk);
    }
    listEl.appendChild(frag);
  }

  function showError() {
    // Make sure the error box is visible even when the load starts on the 추천템 tab.
    if (todayEl) todayEl.hidden = false;
    if (pastEl) pastEl.hidden = true;
    listEl.textContent = '';
    const box = document.createElement('div');
    box.className = 'state';
    const title = document.createElement('p');
    title.className = 'state-title';
    title.textContent = '상품 정보를 불러오지 못했어요';
    const sub = document.createElement('p');
    sub.className = 'state-sub';
    sub.textContent = '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'retry';
    retry.textContent = '다시 불러오기';
    retry.addEventListener('click', loadDeals);
    box.appendChild(title);
    box.appendChild(sub);
    box.appendChild(retry);
    listEl.appendChild(box);
  }
})();
