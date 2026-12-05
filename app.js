(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const app = $('#app'), sheet = $('#sheet');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const START = '2026-12', money = Calc.money, monthName = Calc.monthLabel, day = Calc.dayLabel;
  const lastDay = m => `${m}-${pad(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())}`;
  const addMonth = m => { let y = +m.slice(0, 4), n = +m.slice(5) + 1; if (n > 12) { n = 1; y++; } return `${y}-${pad(n)}`; };
  const shiftDay = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
  const fmtN = n => String(Math.round((+n || 0) * 100) / 100);
  const tone = v => v >= 0.005 ? 'pay' : v <= -0.005 ? 'get' : 'even';
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const pref = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  const P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 016 0"/>',
    meal: '<path d="M7 3v7a2 2 0 002 2v9M11 3v7M7 3v0"/><path d="M17 3c-2 2-2.5 6 0 9v9"/>', wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
    gear: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--card)"/><circle cx="15" cy="12" r="2" fill="var(--card)"/><circle cx="8" cy="18" r="2" fill="var(--card)"/>',
    dots: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>', logout: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', cloud: '<path d="M7 18a4 4 0 01-.5-8A5.5 5.5 0 0117 9a4.5 4.5 0 010 9z"/><path d="M12 11v5M10 14l2 2 2-2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
    check: '<path d="M5 12l5 5 9-10"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  let me = null, D = null, tab = 'home', month = null, mealDate = null, authMode = 'in';
  const canEdit = () => !!(me && ['manager', 'editor'].includes(me.role) && D && D.info && !D.info.closed);
  const isMgr = () => !!(me && me.role === 'manager');
  const busy = () => sheet.open || ['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement || {}).tagName);

  const AV = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  function avatar(name, src, size = '') {
    if (src && AV.test(src)) return `<img class="av ${size}" src="${src}" alt="">`;
    const n = String(name || '?').trim() || '?', ini = n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return `<span class="av ${size}" style="background:hsl(${h} 40% 42%)" aria-hidden="true">${esc(ini)}</span>`;
  }
  const memberAvatar = id => ((D && D.dir || []).find(p => p.member_id === id) || {}).avatar;
  const name = id => ((D && D.all || []).find(m => m.id === id) || {}).name || '?';

  function theme(v) { if (v) pref.set('mm_theme', v); const t = pref.get('mm_theme') || 'system'; t === 'system' ? document.documentElement.removeAttribute('data-theme') : document.documentElement.dataset.theme = t; }
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(t.h); t.h = setTimeout(() => t.className = '', 4200); }
  function save(blob, fname) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  const stamp = () => { const d = new Date(); return `${iso(d)}_${pad(d.getHours())}${pad(d.getMinutes())}`; };

  /* ---------- data ---------- */
  async function gather(get) {
    const months = await get('months', {}); if (!months) return null;
    months.sort((a, b) => a.month.localeCompare(b.month));
    let m = month;
    if (!months.some(x => x.month === m)) { const now = today().slice(0, 7); m = (months.find(x => x.month === now) || months[months.length - 1] || {}).month || null; }
    const f = { month: m }, none = () => [];
    const res = await Promise.all([get('members', {}), m ? get('month_members', f) : none(), m ? get('expenses', f) : none(), m ? get('bazar', f) : none(), m ? get('meals', f) : none(), get('directory', {}), isMgr() ? get('profiles', {}) : none()]);
    if (res.some(x => !x)) return null;
    const [members, mm, expenses, bazar, meals, dir, profiles] = res;
    month = m;
    members.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    const ids = new Set(mm.map(x => x.member_id));
    const d = { months, info: months.find(x => x.month === m), all: members, members: members.filter(x => ids.has(x.id)),
      expenses: expenses.sort((a, b) => b.amount - a.amount || a.title.localeCompare(b.title)), bazar: bazar.sort((a, b) => b.date.localeCompare(a.date)), meals, dir, profiles };
    d.calc = Calc.calculate(d);
    d.sig = m + JSON.stringify(res);
    return d;
  }
  async function monthData(m) {
    const info = D.months.find(x => x.month === m);
    if (m === month) return { month: m, closed: info.closed, members: D.members, bazar: D.bazar, meals: D.meals, expenses: D.expenses };
    const f = { month: m }, [mm, expenses, bazar, meals] = await Promise.all(['month_members', 'expenses', 'bazar', 'meals'].map(t => Store.list(t, f)));
    const ids = new Set(mm.map(x => x.member_id));
    return { month: m, closed: info.closed, members: D.all.filter(x => ids.has(x.id)), bazar, meals, expenses: expenses.sort((a, b) => b.amount - a.amount) };
  }
  function makeRep(d) { const r = Calc.report(d); r.subtitle = `${Store.demo ? 'DEMO DATA  |  ' : ''}Generated ${day(today())}  |  ${r.subtitle}`; return r; }

  let chain = Promise.resolve(), loadingQuiet = false;
  function refresh(quiet) {
    if (quiet && loadingQuiet) return chain;
    if (quiet) loadingQuiet = true;
    chain = chain.then(() => doRefresh(quiet)).finally(() => { if (quiet) loadingQuiet = false; });
    return chain;
  }
  async function doRefresh(quiet) {
    try {
      if (!Store.session()) { me = D = null; return renderAuth(); }
      if (!D) { const cp = Store.peekProfile(); if (cp && cp.role !== 'pending') { me = cp; const c = await gather(Store.peek); if (c) { D = c; render(); } } }
      const failed = await Store.flush(); if (failed.length) toast('Some offline entries were rejected: ' + failed[0], true);
      me = await Store.profile();
      if (me.role === 'pending') { Store.clearCache(); D = null; return renderPending(); }
      const n = await gather(Store.list); n.me = JSON.stringify([me, Store.offline, Store.pending()]);
      const changed = !D || n.sig !== D.sig || n.me !== D.me;
      D = n;
      if (!quiet || (changed && !busy())) render();
      if (changed && sheet.open && sheet.dataset.kind === 'profile') { const el = $('#mystatus'); if (el) el.innerHTML = myStatus(); }
    } catch (e) {
      if (!Store.session()) return renderAuth();
      if (quiet && D) return;
      app.innerHTML = `<main class="auth card"><h2>Could not load</h2><p>${esc(e.message)}</p><button class="btn primary wide" data-act="reload">Try again</button><button class="btn ghost wide" data-act="signout">Log out</button></main>${foot()}`;
    }
  }
  async function act(fn, ok, close) {
    try { const r = await fn(); if (close) sheet.close(); await refresh(); toast(r === 'queued' ? 'Saved on this phone. It will sync when internet returns.' : ok || 'Saved'); return true; }
    catch (e) { toast(e.message, true); return false; }
  }

  /* ---------- screens ---------- */
  const foot = () => `<footer>Design &amp; Developed by Md. Saiful Islam</footer>`;
  const logo = `<span class="logo">${ic('meal')}</span>`;
  function renderAuth() {
    const up = authMode === 'up';
    app.innerHTML = `<main class="auth"><div class="card authcard"><div class="authhead">${logo}<div><h1>Mess Meal</h1><p class="muted">${up ? 'Create your account' : 'Sign in to continue'}</p></div></div>
      ${Store.demo ? '<p class="banner">DEMO: fictional sample data. Press Sign in.</p>' : ''}
      <form data-form="auth">${up ? '<label>Your name<input name="name" maxlength="60" required></label>' : ''}
      <label>Email<input name="email" type="email" autocomplete="username" ${Store.demo ? 'value="manager@demo.local"' : ''} required></label>
      <label>Password<input name="password" type="password" minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}" ${Store.demo ? 'value="demo123"' : ''} required></label>
      <button class="btn primary wide">${up ? 'Sign up' : 'Sign in'}</button></form>
      <button class="btn ghost wide" data-act="authmode">${up ? 'I already have an account' : 'Create a new account'}</button>
      ${up ? '<p class="muted small">After sign up, the manager must give you access.</p>' : ''}</div></main>${foot()}`;
  }
  function renderPending() {
    app.innerHTML = `<main class="auth"><div class="card authcard center">${avatar(me.name || me.email, null, 'xl')}<h2>Waiting for access</h2><p class="muted">${esc(me.email)} is registered. The manager must give you access before you can see anything.</p><button class="btn primary wide" data-act="reload">Check again</button><button class="btn ghost wide" data-act="signout">Log out</button></div></main>${foot()}`;
  }

  const TABS = [['home', 'Home', 'home'], ['bazar', 'Bazar', 'bag'], ['meals', 'Meals', 'meal'], ['costs', 'Costs', 'wallet'], ['manage', 'Manage', 'gear', 1]];
  function render() {
    if (tab === 'manage' && !isMgr()) tab = 'home';
    const y = scrollY, t = pref.get('mm_theme') || 'system';
    const opts = D.months.map(m => `<option value="${m.month}" ${m.month === month ? 'selected' : ''}>${monthName(m.month)}${m.closed ? ' 🔒' : ''}</option>`).join('');
    app.innerHTML = `<header class="top">
      <div class="brand">${logo}<b>Mess Meal</b></div>
      ${D.months.length ? `<select class="month" data-change="month" aria-label="Month">${opts}</select>` : ''}
      <button class="avbtn" data-act="profile" aria-label="My profile">${avatar(me.name || me.email, me.avatar, 'sm')}</button>
      <div class="menuwrap"><button class="icon" data-act="menu" aria-label="Menu">${ic('dots')}</button>
        <div class="menu" id="menu" hidden>
          <div class="menuuser">${avatar(me.name || me.email, me.avatar, 'sm')}<div><b>${esc(me.name || 'No name')}</b><small>${esc(me.role)}</small></div></div>
          <button data-act="profile">${ic('user')}My profile</button>
          <button data-act="pdf" ${D.info ? '' : 'disabled'}>${ic('download')}Download PDF</button>
          ${isMgr() ? `<button data-act="backup" ${D.info ? '' : 'disabled'}>${ic('cloud')}Backup</button>` : ''}
          <div class="menulabel">Theme</div>
          <div class="seg">${['system', 'light', 'dark'].map(v => `<button data-act="theme" data-id="${v}" class="${t === v ? 'on' : ''}">${cap(v)}</button>`).join('')}</div>
          <button data-act="signout" class="red">${ic('logout')}Log out</button>
        </div></div></header>
      ${Store.demo ? '<p class="banner">DEMO: fictional sample data, saved only in this browser.</p>' : ''}
      ${Store.offline || Store.pending() ? `<p class="banner">${Store.offline ? 'Offline: showing saved data. ' : ''}${Store.pending() ? Store.pending() + ' change(s) waiting to sync.' : ''}</p>` : ''}
      ${D.info && D.info.closed ? '<p class="banner">🔒 This month is closed and locked.</p>' : ''}
      <nav class="tabs">${TABS.filter(x => !x[3] || isMgr()).map(x => `<button data-tab="${x[0]}" class="${x[0] === tab ? 'on' : ''}">${ic(x[2])}<span>${x[1]}</span></button>`).join('')}</nav>
      <main>${!D.info && tab !== 'manage' ? empty() : VIEWS[tab]()}</main>${foot()}`;
    scrollTo(0, y);
  }
  const empty = () => `<section class="card center"><h2>No month yet</h2><p class="muted">${isMgr() ? 'Open Manage, add members, then create December 2026.' : 'The manager has not created a month yet.'}</p>${isMgr() ? '<button class="btn primary" data-tab="manage">Open Manage</button>' : ''}</section>`;
  const table = (head, rows, footRow) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">Nothing yet</td></tr>`}</tbody>${footRow ? `<tfoot><tr>${footRow.map(v => `<td>${v}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
  const defDate = () => today().startsWith(month) ? today() : month + '-01';
  const mine = () => D && D.calc && me.member_id && D.calc.rows.find(r => r.id === me.member_id);

  function balanceCard(r, big) {
    const tn = tone(r.net);
    return `<div class="bal ${tn}">${big ? avatar(me.name || me.email, me.avatar, 'lg') : ''}<div class="baltxt"><small>${big ? 'My balance · ' + monthName(month) : esc(r.name)}</small><b>৳ ${money(Math.abs(r.net))}</b><span class="pill ${tn}">${Calc.status(r.net)}</span></div></div>
      <div class="balgrid"><div><span>Meals</span><b>${fmtN(r.meals)}</b></div><div><span>Meal cost</span><b>${money(r.mealCost)}</b></div><div><span>Other share</span><b>${money(r.otherShare)}</b></div><div><span>Bazar paid</span><b>${money(r.bazar)}</b></div></div>`;
  }
  function myStatus() {
    const r = mine();
    if (!D || !D.info) return '<p class="muted">No month yet.</p>';
    if (!r) return `<p class="muted">${me.member_id ? 'You are not a member of this month.' : 'Your login is not linked to a member name yet. Ask the manager.'}</p>`;
    const list = D.bazar.filter(b => b.member_id === r.id);
    return balanceCard(r, true) + `<h4>My bazar this month</h4>` + (list.length ? list.map(b => `<div class="line"><span>${day(b.date)}${b.note ? ' · ' + esc(b.note) : ''}</span><b>৳ ${money(+b.amount)}</b></div>`).join('') : '<p class="muted small">No bazar yet.</p>') + `<p class="muted small">Meal rate now: ৳ ${money(D.calc.mealRate)} · updates automatically</p>`;
  }

  const VIEWS = {
    home() {
      const c = D.calc, r = mine();
      return c.warnings.map(w => `<p class="banner">${w}</p>`).join('')
        + (r ? `<section class="card mine" data-act-card="profile">${balanceCard(r, true)}</section>` : '')
        + `<section class="hero"><div class="heromain"><span>Meal rate</span><b>৳ ${money(c.mealRate)}</b><small>${monthName(month)}</small></div>
          <div class="kpis"><div><span>Total bazar</span><b>৳ ${money(c.totalBazar)}</b></div><div><span>Total meals</span><b>${fmtN(c.totalMeals)}</b></div><div><span>Other cost</span><b>৳ ${money(c.totalOther)}</b></div><div><span>Per person</span><b>৳ ${money(c.otherShare)}</b></div></div></section>
        <section class="card"><div class="sechead"><h2>Members</h2><button class="btn sm" data-act="pdf">${ic('download')}PDF</button></div>
        <div class="mlist">${c.rows.map(x => `<div class="mrow">${avatar(x.name, memberAvatar(x.id))}<div class="mi"><b>${esc(x.name)}</b><small>${fmtN(x.meals)} meals · bazar ৳ ${money(x.bazar)}</small><small class="muted">${money(x.mealCost)} + ${money(x.otherShare)} − ${money(x.bazar)}</small></div><div class="amt ${tone(x.net)}"><b>৳ ${money(Math.abs(x.net))}</b><span class="pill ${tone(x.net)}">${Calc.status(x.net)}</span></div></div>`).join('') || '<p class="muted">No members in this month.</p>'}</div>
        <p class="muted small">Final = meal cost + other cost share − bazar paid · Total ${money(c.totalNet)}</p></section>`;
    },
    bazar() {
      const c = D.calc, groups = [];
      D.bazar.forEach(b => { const g = groups[groups.length - 1]; g && g.date === b.date ? g.items.push(b) : groups.push({ date: b.date, items: [b] }); });
      return `<section class="card"><div class="sechead"><h2>Bazar</h2><span class="chip strong">Total ৳ ${money(c.totalBazar)}</span></div>
        <div class="chips">${c.rows.map(r => `<span class="chip">${esc(r.name)} · ${money(r.bazar)}</span>`).join('')}</div>
        ${canEdit() ? `<button class="btn primary wide" data-act="addbazar">${ic('plus')}Add bazar</button>` : ''}</section>
        ${groups.map(g => `<section class="card dgroup"><div class="dhead"><b>${day(g.date)}</b><span>৳ ${money(g.items.reduce((s, b) => s + +b.amount, 0))}</span></div>
          ${g.items.map(b => `<div class="item">${avatar(name(b.member_id), memberAvatar(b.member_id), 'sm')}<div class="mi"><b>${esc(name(b.member_id))}</b>${b.note ? `<small>${esc(b.note)}</small>` : ''}</div><b class="num">৳ ${money(+b.amount)}</b>${canEdit() ? `<button class="icon" data-act="editbazar" data-id="${b.id}" aria-label="Edit">${ic('edit')}</button>` : ''}</div>`).join('')}</section>`).join('')
        || '<section class="card center muted">No bazar entered yet.</section>'}`;
    },
    meals() {
      if (!mealDate || !mealDate.startsWith(month)) mealDate = defDate();
      const get = (d, id) => D.meals.find(x => x.date === d && x.member_id === id);
      const dates = [...new Set(D.meals.map(m => m.date))].sort().reverse(), saved = D.meals.some(x => x.date === mealDate);
      let h = '';
      if (canEdit()) h = `<section class="card"><div class="sechead"><h2>Daily meals</h2><span class="chip ${saved ? 'ok' : ''}">${saved ? '✓ Saved' : 'Not saved'}</span></div>
        <div class="daynav"><button class="icon round" data-act="daystep" data-id="-1" aria-label="Previous day" ${mealDate <= month + '-01' ? 'disabled' : ''}>${ic('left')}</button>
        <input type="date" data-change="mealdate" value="${mealDate}" min="${month}-01" max="${lastDay(month)}" aria-label="Date">
        <button class="icon round" data-act="daystep" data-id="1" aria-label="Next day" ${mealDate >= lastDay(month) ? 'disabled' : ''}>${ic('right')}</button></div>
        <form data-form="meals"><input type="hidden" name="date" value="${mealDate}">
        ${D.members.map(m => `<div class="mealrow">${avatar(m.name, memberAvatar(m.id), 'sm')}<span>${esc(m.name)}</span><div class="stepper"><button type="button" data-step="-1" aria-label="Less">−</button><input type="number" name="${m.id}" min="0" max="50" step="0.5" inputmode="decimal" value="${(get(mealDate, m.id) || {}).count ?? 0}" aria-label="Meals for ${esc(m.name)}"><button type="button" data-step="1" aria-label="More">+</button></div></div>`).join('')}
        <div class="actions"><button type="button" class="btn" data-act="copyprev">${ic('copy')}Copy last day</button><button class="btn primary">${ic('check')}Save meals</button></div></form></section>`;
      return h + `<section class="card"><h2>Meal chart</h2>${table(['Date', ...D.members.map(m => esc(m.name)), 'Total'],
        dates.map(d => `<tr><td>${canEdit() ? `<button class="link" data-act="pickdate" data-id="${d}">${day(d)}</button>` : day(d)}</td>${D.members.map(m => `<td class="n">${(get(d, m.id) || {}).count ?? '-'}</td>`).join('')}<td class="n">${fmtN(D.meals.filter(x => x.date === d).reduce((s, x) => s + +x.count, 0))}</td></tr>`),
        ['Total', ...D.calc.rows.map(r => fmtN(r.meals)), fmtN(D.calc.totalMeals)])}</section>`;
    },
    costs() {
      const ed = isMgr() && canEdit();
      return `<section class="card"><div class="sechead"><h2>Other costs</h2><span class="chip strong">৳ ${money(D.calc.totalOther)}</span></div>
        <p class="muted small">Shared equally by ${D.members.length} member(s): ৳ ${money(D.calc.otherShare)} each.</p>
        ${D.expenses.map(x => ed ? `<form class="row" data-form="cost" data-id="${x.id}"><input name="title" value="${esc(x.title)}" aria-label="Cost name" required><input name="amount" class="amtin" type="number" step="0.01" min="0" value="${x.amount}" aria-label="Amount" required><button class="icon" aria-label="Save">${ic('check')}</button><button type="button" class="icon red" data-act="delcost" data-id="${x.id}" aria-label="Delete">${ic('trash')}</button></form>` : `<div class="line"><span>${esc(x.title)}</span><b>৳ ${money(+x.amount)}</b></div>`).join('')}
        ${ed ? `<form class="row" data-form="cost"><input name="title" placeholder="New cost name" required><input name="amount" class="amtin" type="number" step="0.01" min="0" placeholder="Amount" required><button class="btn primary sm">${ic('plus')}Add</button></form>` : ''}
        <div class="line total"><span>Total</span><b>৳ ${money(D.calc.totalOther)}</b></div></section>`;
    },
    manage() {
      const last = D.months[D.months.length - 1], next = last ? addMonth(last.month) : START;
      return `<section class="card"><h2>Month</h2><div class="btnrow"><button class="btn primary" data-act="newmonth" data-id="${next}">${ic('plus')}Create ${monthName(next)}</button>
          ${D.info ? `<button class="btn" data-act="close">${D.info.closed ? 'Reopen' : 'Close'} ${monthName(month)}</button>` : ''}</div>
          <p class="muted small">Close locks the month (backup is taken automatically). A new month copies members and costs; nothing is carried over.</p>
          ${D.info ? `<h3>Members in ${monthName(month)}</h3>${D.all.map(m => `<label class="check"><input type="checkbox" data-change="inmonth" data-id="${m.id}" ${D.members.includes(m) ? 'checked' : ''} ${D.info.closed ? 'disabled' : ''}>${avatar(m.name, memberAvatar(m.id), 'sm')}${esc(m.name)}</label>`).join('') || '<p class="muted">Add a member below first.</p>'}` : ''}</section>
        <section class="card"><h2>Mess members</h2>${D.all.map(m => `<form class="row" data-form="member" data-id="${m.id}"><input name="name" value="${esc(m.name)}" aria-label="Member name" required><button class="btn sm">Rename</button></form>`).join('')}
          <form class="row" data-form="member"><input name="name" placeholder="New member name" required><button class="btn primary sm">${ic('plus')}Add</button></form></section>
        <section class="card"><h2>Login access</h2><p class="muted small">No access: cannot open anything · Viewer: sees everything · Editor: also adds bazar and meals · Link each login to its member name for "My balance".</p>
          ${D.profiles.slice().sort((a, b) => (a.role === 'pending') - (b.role === 'pending')).map(p => `<div class="acc">${avatar(p.name || p.email, p.avatar, 'sm')}<div class="mi"><b>${esc(p.name || '(no name)')}</b><small>${esc(p.email)}</small></div>
            <div class="accsel">${p.id === me.id ? '<span class="chip strong">Manager (you)</span>' : `<select data-change="role" data-id="${p.id}" aria-label="Access">${[['pending', 'No access'], ['viewer', 'Viewer'], ['editor', 'Editor'], ['manager', 'Manager']].map(r => `<option value="${r[0]}" ${p.role === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>`}
            <select data-change="link" data-id="${p.id}" aria-label="Linked member"><option value="">Not linked</option>${D.all.map(m => `<option value="${m.id}" ${p.member_id === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div></div>`).join('')}</section>
        <section class="card"><h2>Backup &amp; Google Sheet</h2>
          <div class="line"><span>Google Sheet + Drive</span><b class="${Store.syncEnabled ? 'okt' : 'muted'}">${Store.syncEnabled ? 'Connected' : 'Not set up'}</b></div>
          <div class="line"><span>Auto backup</span><b class="muted">Last day of month, night</b></div>
          <button class="btn primary wide" data-act="backup" ${D.info ? '' : 'disabled'}>${ic('cloud')}Backup now</button>
          ${Store.demo ? '<button class="btn ghost wide" data-act="reset">Reset demo data</button>' : ''}</section>`;
    }
  };

  /* ---------- sheets (dialogs) ---------- */
  function openSheet(kind, html) { sheet.dataset.kind = kind; sheet.innerHTML = `<div class="sheetbody"><button class="icon close" data-act="closesheet" aria-label="Close">${ic('x')}</button>${html}</div>`; if (!sheet.open) sheet.showModal(); }
  function bazarSheet(b) {
    const sel = b ? b.member_id : (D.members.some(m => m.id === me.member_id) ? me.member_id : (D.members[0] || {}).id);
    openSheet('bazar', `<h2>${b ? 'Edit bazar' : 'Add bazar'}</h2><form data-form="bazar" data-id="${b ? b.id : ''}">
      <div class="lbl">Who did the bazar?</div><div class="who">${D.members.map(m => `<label class="whobtn"><input type="radio" name="member" value="${m.id}" ${m.id === sel ? 'checked' : ''} required>${avatar(m.name, memberAvatar(m.id), 'sm')}<span>${esc(m.name)}</span></label>`).join('')}</div>
      <div class="two"><label>Date<input type="date" name="date" min="${month}-01" max="${lastDay(month)}" value="${b ? b.date : defDate()}" required></label>
      <label>Amount (৳)<input type="number" name="amount" step="0.01" min="0.01" inputmode="decimal" value="${b ? b.amount : ''}" placeholder="0.00" required></label></div>
      <label>Note (optional)<input name="note" maxlength="100" value="${esc(b && b.note)}" placeholder="e.g. fish, rice, vegetables"></label>
      <div class="actions">${b ? `<button type="button" class="btn red" data-act="delbazar" data-id="${b.id}">${ic('trash')}Delete</button>` : ''}<button class="btn primary">${ic('check')}${b ? 'Update' : 'Save'}</button></div></form>`);
    setTimeout(() => { const a = sheet.querySelector('[name=amount]'); if (a && !b) a.focus(); }, 50);
  }
  function profileSheet() {
    openSheet('profile', `<div class="proftop">${avatar(me.name || me.email, me.avatar, 'xl')}<div><h2>${esc(me.name || 'No name')}</h2><small class="muted">${esc(me.email)} · ${esc(me.role)}</small>
      <div class="btnrow"><label class="btn sm">${ic('camera')}${me.avatar ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" data-change="avatar" hidden></label>${me.avatar ? '<button class="btn sm ghost" data-act="removephoto">Remove</button>' : ''}</div></div></div>
      <div id="mystatus" class="card soft">${myStatus()}</div>
      <h3>Name</h3><form class="row" data-form="pname"><input name="name" value="${esc(me.name)}" maxlength="60" aria-label="Name" required><button class="btn primary sm">Save</button></form>
      <h3>Change password</h3><form data-form="ppass" class="stack"><input type="password" name="current" placeholder="Current password" autocomplete="current-password" required>
      <input type="password" name="password" placeholder="New password (min 6)" minlength="6" autocomplete="new-password" required><input type="password" name="confirm" placeholder="Confirm new password" minlength="6" autocomplete="new-password" required>
      <button class="btn primary">Change password</button></form>
      <button class="btn ghost wide red" data-act="signout">${ic('logout')}Log out</button>`);
  }
  function backupSheet() {
    openSheet('backup', `<h2>Backup</h2><form data-form="backup"><label>What to back up<select name="which">${D.months.slice().reverse().map(m => `<option value="${m.month}" ${m.month === month ? 'selected' : ''}>${monthName(m.month)}</option>`).join('')}<option value="all">All months (${D.months.length})</option></select></label>
      <ul class="ticks"><li>Excel + PDF download to this device</li><li>${Store.syncEnabled ? 'Excel + PDF saved to Google Drive, folder "Mess Meal Backups"' : 'Google Drive: not set up yet (see the guide)'}</li><li>Automatic backup on the last day of every month at night${Store.syncEnabled ? '' : ' (after Google setup)'}</li></ul>
      <button class="btn primary wide">${ic('cloud')}Backup now</button></form><p id="bkstatus" class="muted small" role="status"></p>`);
  }
  async function shrink(file) {
    if (!/^image\//.test(file.type)) throw new Error('Please choose an image');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Could not read this image')); i.src = url; });
      const s = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 192;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 192, 192);
      return cv.toDataURL('image/jpeg', 0.8);
    } finally { URL.revokeObjectURL(url); }
  }
  async function driveBackup(months, st) {
    try { const r = await Store.backup(months); const m = 'Saved to Google Drive: ' + r.files.join(', '); st ? st.textContent = m : toast('Backup saved to Google Drive'); }
    catch (e) { const m = 'Google Drive backup failed: ' + e.message; st ? st.textContent = m : 0; toast(m, true); }
  }

  /* ---------- actions ---------- */
  const closeMenu = () => { const m = $('#menu'); if (m) m.hidden = true; };
  const ACT = {
    reload: () => refresh(),
    authmode() { authMode = authMode === 'in' ? 'up' : 'in'; renderAuth(); },
    menu() { const m = $('#menu'); m.hidden = !m.hidden; },
    theme(v) { theme(v); $$('[data-act=theme]').forEach(x => x.classList.toggle('on', x.dataset.id === v)); },
    profile: () => profileSheet(),
    backup: () => backupSheet(),
    closesheet: () => sheet.close(),
    signout() { if (Store.pending() && !confirm('Some entries are not synced yet. They stay on this phone until you sign in again. Log out?')) return; sheet.open && sheet.close(); Store.signOut(); tab = 'home'; D = me = null; refresh(); },
    reset() { Store.resetDemo(); month = null; act(async () => {}, 'Demo data reset'); },
    pdf() { if (!D.info) return; try { save(PDF.build([makeRep({ month, closed: D.info.closed, members: D.members, bazar: D.bazar, meals: D.meals, expenses: D.expenses })]), `Mess-Meal-${month}.pdf`); } catch (e) { toast('PDF failed: ' + e.message, true); } },
    addbazar: () => bazarSheet(null),
    editbazar(id) { const b = D.bazar.find(x => x.id === id); if (b) bazarSheet(b); },
    delbazar(id) { if (confirm('Delete this bazar entry?')) act(() => Store.remove('bazar', { id }), 'Deleted', true); },
    delcost(id) { if (confirm('Delete this cost?')) act(() => Store.remove('expenses', { id }), 'Deleted'); },
    daystep(n) { const d = shiftDay(mealDate, +n); if (d.startsWith(month)) { mealDate = d; render(); } },
    pickdate(d) { mealDate = d; render(); scrollTo(0, 0); },
    copyprev() {
      const prev = [...new Set(D.meals.map(m => m.date))].filter(d => d < mealDate).sort().pop();
      if (!prev) return toast('No earlier day with meals', true);
      D.members.forEach(m => { const i = document.querySelector(`[data-form=meals] [name="${m.id}"]`), x = D.meals.find(y => y.date === prev && y.member_id === m.id); if (i) i.value = x ? x.count : 0; });
      toast(`Filled from ${day(prev)}. Press Save meals.`);
    },
    async removephoto() { if (await act(() => Store.patch('profiles', { id: me.id }, { avatar: null }), 'Photo removed')) profileSheet(); },
    async close() {
      const c = !D.info.closed, m = month;
      if (!confirm(c ? `Close ${monthName(m)}? Entries will be locked.` : `Reopen ${monthName(m)}?`)) return;
      if (await act(() => Store.patch('months', { month: m }, { closed: c }), c ? 'Month closed' : 'Month reopened') && c && Store.syncEnabled) driveBackup([m]);
    },
    newmonth(next) {
      if (!D.all.length) return toast('Add members first', true);
      if (!confirm(`Create ${monthName(next)}? A month cannot be deleted from the app.`)) return;
      act(async () => {
        const prev = D.months[D.months.length - 1];
        let mm = D.all.map(m => m.id), ex = [['House Rent', 8100], ['Current Bill', 1000], ['Khala', 2800], ['Gas', 1500], ['Moyla', 150]].map(x => ({ title: x[0], amount: x[1] }));
        if (prev) { mm = (await Store.list('month_members', { month: prev.month })).map(x => x.member_id); ex = await Store.list('expenses', { month: prev.month }); }
        await Store.save('months', { month: next, closed: false });
        if (mm.length) await Store.save('month_members', mm.map(id => ({ month: next, member_id: id })));
        if (ex.length) await Store.save('expenses', ex.map(e => ({ id: Store.uuid(), month: next, title: e.title, amount: e.amount })));
        month = next;
      }, monthName(next) + ' created');
    }
  };
  const FORM = {
    async auth(f) {
      try {
        if (authMode === 'up') { const ok = await Store.signUp(f.name.trim(), f.email.trim(), f.password); authMode = 'in'; if (!ok) { renderAuth(); return toast('Check your email to confirm, then sign in.'); } }
        else await Store.signIn(f.email.trim(), f.password);
        refresh();
      } catch (e) { toast(e.message, true); }
    },
    bazar(f, id) {
      const amount = +f.amount; if (!(amount > 0) || !f.member || !f.date.startsWith(month)) return toast('Check name, date and amount', true);
      return act(() => Store.save('bazar', { id: id || Store.uuid(), month, member_id: f.member, date: f.date, amount, note: f.note.trim() }), id ? 'Updated' : 'Bazar saved', true);
    },
    meals(f) {
      const rows = D.members.map(m => ({ month, date: f.date, member_id: m.id, count: +f[m.id] }));
      if (!f.date.startsWith(month) || rows.some(r => !(r.count >= 0 && r.count <= 50))) return toast('Check date and meal numbers', true);
      return act(() => Store.save('meals', rows), 'Meals saved for ' + day(f.date));
    },
    cost(f, id) { return act(() => Store.save('expenses', { id: id || Store.uuid(), month, title: f.title.trim(), amount: +f.amount })); },
    member(f, id) { const n = f.name.trim(); if (n) return act(() => id ? Store.patch('members', { id }, { name: n }) : Store.save('members', { id: Store.uuid(), name: n, sort: D.all.length })); },
    async pname(f) { if (await act(() => Store.patch('profiles', { id: me.id }, { name: f.name.trim() }), 'Name saved')) profileSheet(); },
    async ppass(f) {
      if (f.password !== f.confirm) return toast('New passwords do not match', true);
      if (Store.demo) return toast('Password change works after Supabase is connected', true);
      try { await Store.checkPassword(me.email, f.current); } catch (e) { return toast(/invalid/i.test(e.message) ? 'Current password is wrong' : e.message, true); }
      try { await Store.updateUser({ password: f.password }); toast('Password changed'); profileSheet(); } catch (e) { toast(e.message, true); }
    },
    async backup(f) {
      const st = $('#bkstatus'), months = f.which === 'all' ? D.months.map(m => m.month) : [f.which];
      try {
        st.textContent = 'Preparing files…';
        const reps = []; for (const m of months) reps.push(makeRep(await monthData(m)));
        const base = `Mess-Meal-${months.length === 1 ? months[0] : 'All-Months'}_${stamp()}`;
        save(XLSX.build(reps.map(r => Object.assign({ name: r.sheet }, Calc.layout(r)))), base + '.xlsx');
        save(PDF.build(reps), base + '.pdf');
        if (!Store.syncEnabled) { st.textContent = 'Downloaded Excel + PDF. Google Drive backup is not set up yet.'; return; }
        st.textContent = 'Downloaded. Saving to Google Drive…';
        await driveBackup(months, st);
      } catch (e) { st.textContent = 'Backup problem: ' + e.message; toast(e.message, true); }
    }
  };
  const CHANGE = {
    month(el) { month = el.value; mealDate = null; D = null; refresh(); },
    mealdate(el) { if (el.value && el.value.startsWith(month)) { mealDate = el.value; render(); } },
    role: el => act(() => Store.patch('profiles', { id: el.dataset.id }, { role: el.value }), 'Access updated'),
    link: el => act(() => Store.patch('profiles', { id: el.dataset.id }, { member_id: el.value || null }), 'Link updated'),
    async avatar(el) {
      const f = el.files && el.files[0]; if (!f) return;
      try { const data = await shrink(f); if (await act(() => Store.patch('profiles', { id: me.id }, { avatar: data }), 'Photo updated')) profileSheet(); }
      catch (e) { toast(e.message, true); }
    },
    inmonth(el) {
      const f = { month, member_id: el.dataset.id };
      if (!el.checked && (D.bazar.some(b => b.member_id === f.member_id) || D.meals.some(m => m.member_id === f.member_id && +m.count > 0))) { el.checked = true; return toast('This member has bazar or meals this month. Remove those first.', true); }
      act(async () => { if (el.checked) return Store.save('month_members', f); await Store.remove('meals', f); await Store.remove('month_members', f); });
    }
  };

  document.addEventListener('click', e => {
    const m = $('#menu'); if (m && !m.hidden && !e.target.closest('.menuwrap')) m.hidden = true;
    const card = e.target.closest('[data-act-card]'); if (card && !e.target.closest('button')) return ACT[card.dataset.actCard]();
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.tab) { tab = b.dataset.tab; render(); scrollTo(0, 0); }
    else if (b.dataset.step) { const i = b.parentElement.querySelector('input'); i.value = Math.max(0, Math.min(50, (+i.value || 0) + +b.dataset.step)); }
    else if (b.dataset.act) { if (b.closest('.menu') && b.dataset.act !== 'theme') closeMenu(); ACT[b.dataset.act](b.dataset.id); }
  });
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  document.addEventListener('submit', async e => {
    e.preventDefault(); const form = e.target, b = e.submitter; if (b) b.disabled = true;
    try { await FORM[form.dataset.form](Object.fromEntries(new FormData(form)), form.dataset.id); } finally { if (b) b.disabled = false; }
  });
  document.addEventListener('change', e => { const k = e.target.dataset.change; if (k) CHANGE[k](e.target); });
  addEventListener('online', () => refresh(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && me && me.role !== 'pending') refresh(true); });
  setInterval(() => { if (document.visibilityState === 'visible' && me && me.role !== 'pending' && Store.session()) refresh(true); }, 30000);
  theme(); refresh();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const had = !!navigator.serviceWorker.controller; let done = false;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done && !busy()) { done = true; location.reload(); } });
  }
})();
