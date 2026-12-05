(function () {
  const $ = s => document.querySelector(s), app = $('#app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const START = '2026-12', money = Calc.money;
  const monthName = m => new Date(m + '-01T00:00:00').toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const day = d => new Date(d + 'T00:00:00').toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const lastDay = m => `${m}-${pad(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())}`;
  const addMonth = m => { let y = +m.slice(0, 4), n = +m.slice(5) + 1; if (n > 12) { n = 1; y++; } return `${y}-${pad(n)}`; };
  const pref = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  let me, D, tab = 'home', month = null, mealDate = null, editing = null, authMode = 'in';
  const canEdit = () => ['manager', 'editor'].includes(me.role) && D.info && !D.info.closed;
  const isMgr = () => me.role === 'manager';

  function theme(v) { if (v) pref.set('mm_theme', v); const t = pref.get('mm_theme') || 'system'; t === 'system' ? document.documentElement.removeAttribute('data-theme') : document.documentElement.dataset.theme = t; }
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(t.h); t.h = setTimeout(() => t.className = '', 4000); }

  async function load() {
    const months = (await Store.list('months')).sort((a, b) => a.month.localeCompare(b.month));
    if (!months.some(m => m.month === month)) { const now = today().slice(0, 7); month = (months.find(m => m.month === now) || months[months.length - 1] || {}).month || null; }
    const f = { month };
    const [members, mm, expenses, bazar, meals, profiles] = await Promise.all([
      Store.list('members'), ...['month_members', 'expenses', 'bazar', 'meals'].map(t => month ? Store.list(t, f) : []),
      isMgr() ? Store.list('profiles') : []]);
    members.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    const ids = new Set(mm.map(x => x.member_id));
    D = { months, info: months.find(m => m.month === month), all: members, members: members.filter(m => ids.has(m.id)), expenses, bazar: bazar.sort((a, b) => b.date.localeCompare(a.date)), meals, profiles };
    D.calc = Calc.calculate(D);
  }

  async function refresh() {
    try {
      if (!Store.session()) return renderAuth();
      const failed = await Store.flush(); if (failed.length) toast('Some offline entries were rejected: ' + failed[0], true);
      me = await Store.profile();
      if (me.role === 'pending') return renderPending();
      await load(); render();
    } catch (e) {
      if (!Store.session()) return renderAuth();
      app.innerHTML = `<main class="auth card"><h2>Could not load</h2><p>${esc(e.message)}</p><button data-act="reload">Try again</button><button class="ghost" data-act="signout">Sign out</button></main>${foot()}`;
    }
  }
  async function act(fn, ok) {
    try { const r = await fn(); await refresh(); toast(r === 'queued' ? 'Saved on this phone. It will sync when internet returns.' : ok || 'Saved'); }
    catch (e) { toast(e.message, true); }
  }
  const foot = () => `<footer>Design &amp; Developed by Md. Saiful Islam</footer>`;
  const themeBtn = () => { const t = pref.get('mm_theme') || 'system'; return `<select data-change="theme" aria-label="Theme">${['system', 'light', 'dark'].map(v => `<option value="${v}" ${v === t ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select>`; };
  const serverForm = () => { const s = Store.server(); return `<form data-form="server"><label>Supabase URL<input name="url" value="${esc(s.SUPABASE_URL)}" placeholder="https://xxxx.supabase.co"></label><label>Anon (public) key<input name="key" value="${esc(s.SUPABASE_ANON_KEY)}"></label><button class="ghost">Save server settings</button><p class="muted">Leave both empty to use the default from config.js.</p></form>`; };

  function renderAuth() {
    const up = authMode === 'up';
    app.innerHTML = `<main class="auth card"><h1>Mess Meal</h1><p class="muted">${up ? 'Create your account' : 'Sign in to continue'}</p>
      ${Store.demo ? '<p class="banner">DEMO: fictional sample data. Press Sign in.</p>' : ''}
      <form data-form="auth">${up ? '<label>Your name<input name="name" required></label>' : ''}
      <label>Email<input name="email" type="email" autocomplete="username" ${Store.demo ? 'value="manager@demo.local"' : ''} required></label>
      <label>Password<input name="password" type="password" minlength="6" autocomplete="current-password" ${Store.demo ? 'value="demo123"' : ''} required></label>
      <button>${up ? 'Sign up' : 'Sign in'}</button></form>
      <button class="link" data-act="authmode">${up ? 'I already have an account' : 'Create a new account'}</button>
      <details><summary>Server settings</summary>${serverForm()}</details>${themeBtn()}</main>${foot()}`;
  }
  function renderPending() {
    app.innerHTML = `<main class="auth card"><h2>Waiting for approval</h2><p>${esc(me.email)} is registered. Ask the manager to give you access.</p><button data-act="reload">Check again</button><button class="ghost" data-act="signout">Sign out</button></main>${foot()}`;
  }

  const TABS = [['home', 'Summary'], ['bazar', 'Bazar'], ['meals', 'Meals'], ['costs', 'Costs'], ['manage', 'Settings']];
  function render() {
    const opts = D.months.map(m => `<option value="${m.month}" ${m.month === month ? 'selected' : ''}>${monthName(m.month)}${m.closed ? ' (closed)' : ''}</option>`).join('');
    app.innerHTML = `<header><div class="bar"><b>Mess Meal</b><span class="chip">${esc(me.role)}</span>${themeBtn()}</div>
      <div class="bar">${D.months.length ? `<select data-change="month" aria-label="Month">${opts}</select>` : ''}<button data-act="pdf" ${D.info ? '' : 'disabled'}>Download PDF</button></div></header>
      ${Store.demo ? '<p class="banner">DEMO: fictional sample data, saved only in this browser.</p>' : ''}
      ${Store.offline || Store.pending() ? `<p class="banner">${Store.offline ? 'Offline: showing saved data. ' : ''}${Store.pending()} change(s) waiting to sync.</p>` : ''}
      ${D.info && D.info.closed ? '<p class="banner">This month is closed and locked.</p>' : ''}
      <nav>${TABS.map(t => `<button data-tab="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</nav>
      <main>${!D.info && tab !== 'manage' ? `<section class="card"><h2>No month yet</h2><p>${isMgr() ? 'Add members in Settings, then create December 2026.' : 'The manager has not created a month yet.'}</p></section>` : VIEWS[tab]()}</main>${foot()}`;
  }
  const table = (head, rows, footRow) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">Nothing yet</td></tr>`}</tbody>${footRow ? `<tfoot><tr>${footRow.map(v => `<td>${v}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
  const name = id => (D.all.find(m => m.id === id) || {}).name || '?';
  const options = sel => D.members.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
  const defDate = () => today().startsWith(month) ? today() : month + '-01';

  const VIEWS = {
    home() {
      const c = D.calc;
      return c.warnings.map(w => `<p class="banner">${w}</p>`).join('') + `<div class="stats">${[['Total bazar', money(c.totalBazar)], ['Total meals', c.totalMeals], ['Meal rate', money(c.mealRate)], ['Other cost', money(c.totalOther)], ['Other / person', money(c.otherShare)]].map(s => `<div class="card"><span>${s[0]}</span><b>${s[1]}</b></div>`).join('')}</div>
      <div class="people">${c.rows.map(r => `<article class="card"><h3>${esc(r.name)}</h3><div class="net ${r.net >= 0.005 ? 'pay' : 'get'}"><span>${Calc.status(r.net)}</span><b>৳ ${money(Math.abs(r.net))}</b></div>
      <dl><dt>Meals</dt><dd>${r.meals}</dd><dt>Meal cost</dt><dd>${money(r.mealCost)}</dd><dt>Other cost share</dt><dd>${money(r.otherShare)}</dd><dt>Bazar paid</dt><dd>− ${money(r.bazar)}</dd></dl></article>`).join('')}</div>
      <p class="muted">Final = meal cost + other cost share − bazar paid. Total of all finals: ${money(c.totalNet)}</p>`;
    },
    bazar() {
      const e = D.bazar.find(b => b.id === editing);
      return (canEdit() ? `<form class="card grid" data-form="bazar"><h2>${e ? 'Edit bazar' : 'Add bazar'}</h2><label>Who<select name="member" required>${options(e && e.member_id)}</select></label>
        <label>Date<input type="date" name="date" min="${month}-01" max="${lastDay(month)}" value="${e ? e.date : defDate()}" required></label>
        <label>Amount (৳)<input type="number" name="amount" step="0.01" min="0.01" inputmode="decimal" value="${e ? e.amount : ''}" required></label>
        <label>Note (optional)<input name="note" maxlength="100" value="${esc(e && e.note)}"></label><button>${e ? 'Update' : 'Save'}</button>${e ? '<button type="button" class="ghost" data-act="cancel">Cancel</button>' : ''}</form>` : '')
        + `<section class="card"><h2>Bazar list</h2>${table(['Date', 'Name', 'Amount', 'Note', ''], D.bazar.map(b => `<tr><td>${day(b.date)}</td><td>${esc(name(b.member_id))}</td><td class="n">${money(+b.amount)}</td><td>${esc(b.note)}</td><td>${canEdit() ? `<button class="mini" data-act="edit" data-id="${b.id}">Edit</button><button class="mini danger" data-act="delbazar" data-id="${b.id}">Delete</button>` : ''}</td></tr>`), ['Total', '', `<span class="n">${money(D.calc.totalBazar)}</span>`, '', ''])}</section>`;
    },
    meals() {
      if (!mealDate || !mealDate.startsWith(month)) mealDate = defDate();
      const get = (d, id) => D.meals.find(x => x.date === d && x.member_id === id);
      const dates = [...new Set(D.meals.map(m => m.date))].sort();
      return (canEdit() ? `<form class="card" data-form="meals"><h2>Daily meal entry</h2><label>Date<input type="date" data-change="mealdate" name="date" min="${month}-01" max="${lastDay(month)}" value="${mealDate}" required></label>
        ${D.members.map(m => `<div class="mealrow"><span>${esc(m.name)}</span><button type="button" class="step" data-step="-1" aria-label="Less">−</button><input type="number" name="${m.id}" min="0" max="50" step="0.5" inputmode="decimal" value="${(get(mealDate, m.id) || {}).count ?? 0}"><button type="button" class="step" data-step="1" aria-label="More">+</button></div>`).join('')}
        <button>Save meals</button></form>` : '')
        + `<section class="card"><h2>Meal chart</h2>${table(['Date', ...D.members.map(m => esc(m.name)), 'Total'], dates.map(d => `<tr><td>${canEdit() ? `<button class="link" data-act="pickdate" data-id="${d}">${day(d)}</button>` : day(d)}</td>${D.members.map(m => `<td class="n">${(get(d, m.id) || {}).count ?? '-'}</td>`).join('')}<td class="n">${D.meals.filter(x => x.date === d).reduce((s, x) => s + +x.count, 0)}</td></tr>`), ['Total', ...D.calc.rows.map(r => r.meals), D.calc.totalMeals])}</section>`;
    },
    costs() {
      const ed = isMgr() && canEdit();
      return `<section class="card"><h2>Other costs: ${monthName(month)}</h2><p class="muted">Shared equally by ${D.members.length} member(s).</p>
      ${D.expenses.map(x => ed ? `<form class="row" data-form="cost" data-id="${x.id}"><input name="title" value="${esc(x.title)}" aria-label="Cost name" required><input name="amount" type="number" step="0.01" min="0" value="${x.amount}" aria-label="Amount" required><button class="mini">Update</button><button type="button" class="mini danger" data-act="delcost" data-id="${x.id}">Delete</button></form>` : `<div class="line"><span>${esc(x.title)}</span><b>${money(+x.amount)}</b></div>`).join('')}
      ${ed ? `<form class="row" data-form="cost"><input name="title" placeholder="New cost name" required><input name="amount" type="number" step="0.01" min="0" placeholder="Amount" required><button class="mini">Add</button></form>` : ''}
      <div class="line total"><span>Total</span><b>${money(D.calc.totalOther)}</b></div></section>`;
    },
    manage() {
      let h = '';
      if (isMgr()) {
        const last = D.months[D.months.length - 1], next = last ? addMonth(last.month) : START;
        h += `<section class="card"><h2>Month</h2><button data-act="newmonth" data-id="${next}">Create ${monthName(next)}</button>
          ${D.info ? `<button class="ghost" data-act="close">${D.info.closed ? 'Reopen' : 'Close'} ${monthName(month)}</button><h3>Members in ${monthName(month)}</h3>${D.all.map(m => `<label class="check"><input type="checkbox" data-change="inmonth" data-id="${m.id}" ${D.members.includes(m) ? 'checked' : ''} ${D.info.closed ? 'disabled' : ''}>${esc(m.name)}</label>`).join('') || '<p class="muted">Add a member below first.</p>'}` : ''}</section>
          <section class="card"><h2>Mess members</h2>${D.all.map(m => `<form class="row" data-form="member" data-id="${m.id}"><input name="name" value="${esc(m.name)}" required><button class="mini">Rename</button></form>`).join('')}<form class="row" data-form="member"><input name="name" placeholder="New member name" required><button class="mini">Add</button></form></section>
          <section class="card"><h2>Login access</h2><p class="muted">Viewer sees everything. Editor can also add bazar and meals.</p>${D.profiles.map(p => `<div class="line"><span>${esc(p.name || p.email)}<br><small class="muted">${esc(p.email)}</small></span>${p.id === me.id ? '<b>Manager (you)</b>' : `<select data-change="role" data-id="${p.id}">${[['pending', 'No access'], ['viewer', 'Viewer'], ['editor', 'Editor'], ['manager', 'Manager']].map(r => `<option value="${r[0]}" ${p.role === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>`}</div>`).join('')}</section>`;
      }
      return h + `<section class="card"><h2>Account</h2><p>${esc(me.email)}</p><button class="ghost" data-act="signout">Sign out</button>${Store.demo ? '<button class="ghost" data-act="reset">Reset demo data</button>' : ''}<details><summary>Server settings</summary>${serverForm()}</details></section>`;
    }
  };

  function makePDF() {
    const c = D.calc, nm = monthName(month);
    return PDF.build(p => {
      p.text('Mess Meal Report: ' + nm, 36, true);
      p.text(`${Store.demo ? 'DEMO DATA  |  ' : ''}Generated ${day(today())}  |  ${D.info.closed ? 'Month closed' : 'Month open (not final)'}${Store.pending() ? '  |  includes unsynced entries' : ''}`, 19, false, '#5b6773');
      p.table('Final settlement (BDT)', ['Name', 'Meals', 'Meal cost', 'Other share', 'Bazar paid', 'Amount', 'Status'], [20, 9, 14, 14, 14, 13, 16],
        c.rows.map(r => [r.name, r.meals, money(r.mealCost), money(r.otherShare), money(r.bazar), money(Math.abs(r.net)), Calc.status(r.net)]),
        ['Total', c.totalMeals, money(c.totalBazar), money(c.totalOther), money(c.totalBazar), money(c.totalNet), 'Net']);
      p.table('Month totals', ['Item', 'Value'], [60, 40], [['Total bazar', money(c.totalBazar)], ['Total meals', c.totalMeals], ['Meal rate', money(c.mealRate)], ['Total other cost', money(c.totalOther)], ['Other cost per person', money(c.otherShare)]]);
      p.table('Other costs', ['Cost', 'Amount'], [60, 40], D.expenses.map(e => [e.title, money(+e.amount)]), ['Total', money(c.totalOther)]);
      c.rows.forEach(r => {
        const list = D.bazar.filter(b => b.member_id === r.id).slice().reverse();
        p.table(`${r.name}: bazar`, ['Date', 'Note', 'Amount'], [25, 55, 20], list.map(b => [day(b.date), b.note || '', money(+b.amount)]), ['Total', '', money(r.bazar)]);
      });
      const dates = [...new Set(D.meals.map(m => m.date))].sort();
      for (let i = 0; i < D.members.length; i += 6) {
        const g = D.members.slice(i, i + 6);
        p.table('Daily meals', ['Date', ...g.map(m => m.name)], [20, ...g.map(() => 80 / g.length)], dates.map(d => [day(d), ...g.map(m => (D.meals.find(x => x.date === d && x.member_id === m.id) || {}).count ?? '-')]), ['Total', ...g.map(m => c.rows.find(r => r.id === m.id).meals)]);
      }
    });
  }

  const ACT = {
    reload: refresh,
    authmode() { authMode = authMode === 'in' ? 'up' : 'in'; renderAuth(); },
    signout() { if (Store.pending() && !confirm('Some entries are not synced yet. They stay on this phone until you sign in again. Sign out?')) return; Store.signOut(); tab = 'home'; refresh(); },
    reset() { Store.resetDemo(); month = null; act(async () => {}, 'Demo data reset'); },
    pdf() { try { const a = document.createElement('a'); a.href = URL.createObjectURL(makePDF()); a.download = `mess-report-${month}.pdf`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } catch (e) { toast('PDF failed: ' + e.message, true); } },
    edit(id) { editing = id; render(); scrollTo(0, 0); },
    cancel() { editing = null; render(); },
    pickdate(d) { mealDate = d; render(); scrollTo(0, 0); },
    delbazar(id) { if (confirm('Delete this bazar entry?')) act(() => Store.remove('bazar', { id }), 'Deleted'); },
    delcost(id) { if (confirm('Delete this cost?')) act(() => Store.remove('expenses', { id }), 'Deleted'); },
    close() { const c = !D.info.closed; if (confirm(c ? 'Close this month? Entries will be locked.' : 'Reopen this month?')) act(() => Store.patch('months', { month }, { closed: c })); },
    newmonth(next) {
      if (!D.all.length) return toast('Add members first', true);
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
        if (authMode === 'up') { const ok = await Store.signUp(f.name.trim(), f.email, f.password); authMode = 'in'; if (!ok) { renderAuth(); return toast('Check your email to confirm, then sign in.'); } }
        else await Store.signIn(f.email, f.password);
        refresh();
      } catch (e) { toast(e.message, true); }
    },
    server(f) { const u = f.url.trim(), k = f.key.trim(); if (!!u !== !!k) return toast('Fill both fields, or leave both empty', true); if (u && !/^https:\/\//.test(u)) return toast('URL must start with https://', true); Store.setServer(u, k); location.reload(); },
    bazar(f) {
      const amount = +f.amount; if (!(amount > 0) || !f.member || !f.date.startsWith(month)) return toast('Check name, date and amount', true);
      const row = { id: editing || Store.uuid(), month, member_id: f.member, date: f.date, amount, note: f.note.trim() };
      act(async () => { const r = await Store.save('bazar', row); editing = null; return r; });
    },
    meals(f) {
      const rows = D.members.map(m => ({ month, date: f.date, member_id: m.id, count: +f[m.id] }));
      if (!f.date.startsWith(month) || rows.some(r => !(r.count >= 0))) return toast('Check date and meal numbers', true);
      act(() => Store.save('meals', rows), 'Meals saved for ' + day(f.date));
    },
    cost(f, id) { act(() => Store.save('expenses', { id: id || Store.uuid(), month, title: f.title.trim(), amount: +f.amount })); },
    member(f, id) { const n = f.name.trim(); if (!n) return; act(() => id ? Store.patch('members', { id }, { name: n }) : Store.save('members', { id: Store.uuid(), name: n, sort: D.all.length })); }
  };
  const CHANGE = {
    theme: el => theme(el.value),
    month: el => { month = el.value; editing = mealDate = null; act(async () => {}, monthName(month)); },
    mealdate: el => { if (el.value && el.value.startsWith(month)) { mealDate = el.value; render(); } },
    role: el => act(() => Store.patch('profiles', { id: el.dataset.id }, { role: el.value }), 'Access updated'),
    inmonth: el => {
      const f = { month, member_id: el.dataset.id };
      if (!el.checked && (D.bazar.some(b => b.member_id === f.member_id) || D.meals.some(m => m.member_id === f.member_id && +m.count > 0))) { el.checked = true; return toast('This member has bazar or meals this month. Remove those first.', true); }
      act(async () => { if (el.checked) return Store.save('month_members', f); await Store.remove('meals', f); await Store.remove('month_members', f); });
    }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; editing = null; render(); }
    else if (b.dataset.step) { const i = b.parentElement.querySelector('input'); i.value = Math.max(0, (+i.value || 0) + +b.dataset.step); }
    else if (b.dataset.act) ACT[b.dataset.act](b.dataset.id);
  });
  document.addEventListener('submit', async e => {
    e.preventDefault(); const form = e.target, b = e.submitter; if (b) b.disabled = true;
    await FORM[form.dataset.form](Object.fromEntries(new FormData(form)), form.dataset.id);
    setTimeout(() => { if (b) b.disabled = false; }, 600);
  });
  document.addEventListener('change', e => { const k = e.target.dataset.change; if (k) CHANGE[k](e.target); });
  addEventListener('online', refresh);
  theme(); refresh();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
