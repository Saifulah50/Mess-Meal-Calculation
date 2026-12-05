/* Data layer: Supabase (REST, no external library) or a local demo with fictional data. */
(function () {
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys(p) { try { return Object.keys(localStorage).filter(k => k.startsWith(p)); } catch (e) { return []; } }
  };
  LS.del('mm_server');   // the server address comes only from config.js
  const cfg = window.APP_CONFIG || {};
  const URL_ = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const KEY = String(cfg.SUPABASE_ANON_KEY || '').trim();
  const SYNC = String(cfg.SHEET_SYNC_URL || '').trim();
  const demo = !(URL_ && KEY);
  const KEYS = { members: ['id'], months: ['month'], month_members: ['month', 'member_id'], expenses: ['id'], bazar: ['id'], meals: ['date', 'member_id'], profiles: ['id'], directory: ['id'] };
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));

  function seed() {
    const members = ['Demo Arif', 'Demo Babu', 'Demo Chayan', 'Demo Dipu'].map((name, i) => ({ id: 'm' + (i + 1), name, sort: i }));
    const m = '2026-12';
    const bazar = [[1, 1, 210], [3, 1, 235], [3, 2, 660], [2, 3, 480], [4, 4, 350]].map((x, i) => ({ id: 'b' + i, month: m, member_id: 'm' + x[1], date: m + '-0' + x[0], amount: x[2], note: 'sample' }));
    const meals = [];
    [[2, 1, 2, 1], [1, 2, 1, 2], [1, 2, 2, 2], [2, 0, 2, 1]].forEach((r, d) => r.forEach((c, i) => meals.push({ month: m, date: m + '-0' + (d + 1), member_id: 'm' + (i + 1), count: c })));
    const expenses = [['House Rent', 8100], ['Current Bill', 1000], ['Khala', 2800], ['Gas', 1500], ['Moyla', 150]].map((x, i) => ({ id: 'e' + i, month: m, title: x[0], amount: x[1] }));
    return { members, months: [{ month: m, closed: false }], month_members: members.map(x => ({ month: m, member_id: x.id })), expenses, bazar, meals,
      profiles: [{ id: 'demo', email: 'manager@demo.local', name: 'Demo Manager', role: 'manager', member_id: 'm1', avatar: null },
        { id: 'demo3', email: 'babu@demo.local', name: 'Demo Babu', role: 'viewer', member_id: 'm2', avatar: null },
        { id: 'demo2', email: 'new@demo.local', name: 'Demo New User', role: 'pending', member_id: null, avatar: null }] };
  }
  let mem = null;
  const demoDB = () => mem || (mem = LS.get('mm_demo', null) || seed());
  const same = (t, a, b) => KEYS[t].every(k => a[k] === b[k]);
  const match = (r, f) => Object.entries(f).every(([k, v]) => r[k] === v);

  let session = LS.get('mm_session', null);
  const setSession = s => { session = s; s ? LS.set('mm_session', s) : LS.del('mm_session'); };
  class NetError extends Error {}

  async function http(path, opt = {}, token) {
    let res;
    try {
      res = await fetch(URL_ + path, { method: opt.method || 'GET', body: opt.body ? JSON.stringify(opt.body) : undefined,
        headers: Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, opt.headers || {}) });
    } catch (e) { throw new NetError('No internet connection'); }
    const text = await res.text(); let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) {}
    if (!res.ok) {
      if (res.status >= 500) throw new NetError('Server is not responding (' + res.status + ')');
      let msg = (data && (data.msg || data.message || data.error_description)) || 'Request failed (' + res.status + ')';
      if (/profiles_member_once/.test(msg)) msg = 'This member is already linked to another login';
      const err = new Error(msg); err.status = res.status; throw err;
    }
    return data;
  }
  const keep = d => setSession({ access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in - 60) * 1000, uid: d.user.id, email: d.user.email });
  async function token() {
    if (!session) throw new Error('Please sign in');
    if (Date.now() > session.exp) {
      try { keep(await http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh } })); }
      catch (e) { if (!(e instanceof NetError)) setSession(null); throw e; }
    }
    return session.access;
  }
  const query = f => Object.entries(f).map(([k, v]) => k + '=eq.' + encodeURIComponent(v)).join('&');

  async function remote(op) {
    const t = await token();
    if (op.type === 'save') return http(`/rest/v1/${op.table}?on_conflict=${KEYS[op.table].join(',')}`, { method: 'POST', body: op.rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }, t);
    const r = await http(`/rest/v1/${op.table}?${query(op.filter)}`, { method: op.type === 'remove' ? 'DELETE' : 'PATCH', body: op.patch, headers: { Prefer: 'return=representation' } }, t);
    if (op.type === 'patch' && !r.length) throw new Error('Not allowed, or the record no longer exists');
    return r;
  }
  function local(op) {
    const db = demoDB(), T = db[op.table];
    if (op.table === 'profiles' && op.patch && op.patch.member_id && T.some(p => p.member_id === op.patch.member_id && !match(p, op.filter))) throw new Error('This member is already linked to another login');
    if (op.type === 'save') op.rows.forEach(r => { const i = T.findIndex(x => same(op.table, x, r)); i < 0 ? T.push({ ...r }) : Object.assign(T[i], r); });
    if (op.type === 'patch') T.filter(r => match(r, op.filter)).forEach(r => Object.assign(r, op.patch));
    if (op.type === 'remove') db[op.table] = T.filter(r => !match(r, op.filter));
    if (!LS.set('mm_demo', db)) throw new Error('Demo storage is full (photo too big?)');
  }
  const outbox = () => LS.get('mm_outbox', []);
  const queueable = op => op.table === 'bazar' || op.table === 'meals';
  const opMonth = op => (op.rows && op.rows[0] && op.rows[0].month) || (op.filter && op.filter.month) || null;

  async function write(op) {
    if (demo) return local(op);
    const mine = () => outbox().filter(o => o.uid === session.uid);
    if (queueable(op) && mine().length) await flush();
    try {
      if (queueable(op) && mine().length) throw new NetError('Waiting to sync');
      await remote(op);
      if (op.table !== 'profiles') ping(opMonth(op));
    } catch (e) {
      if (!(e instanceof NetError) || !queueable(op)) throw e;
      if (!LS.set('mm_outbox', outbox().concat({ ...op, uid: session.uid }))) throw e;
      return 'queued';
    }
  }
  let flushing = null;
  function flush() {
    if (demo || !session) return Promise.resolve([]);
    return flushing || (flushing = (async () => {
      const failed = [];
      for (;;) {
        const all = outbox(), i = all.findIndex(o => o.uid === session.uid);
        if (i < 0) break;
        try { await remote(all[i]); ping(opMonth(all[i])); }
        catch (e) { if (e instanceof NetError || e.status === 401 || !session) break; failed.push(e.message); }
        const now = outbox(); now.splice(i, 1); LS.set('mm_outbox', now);
      }
      return failed;
    })().finally(() => flushing = null));
  }

  function demoRows(table, filter) {
    const db = demoDB();
    if (table === 'directory') return db.profiles.filter(p => p.role !== 'pending').map(p => ({ id: p.id, name: p.name, avatar: p.avatar, member_id: p.member_id }));
    return db[table].filter(r => match(r, filter)).map(r => ({ ...r }));
  }
  async function select(table, filter) {
    if (demo) return demoRows(table, filter);
    const t = await token(), out = [];
    if (table === 'directory') return http('/rest/v1/rpc/directory', { method: 'POST', body: {} }, t);
    for (let off = 0; ; off += 1000) {
      const page = await http(`/rest/v1/${table}?select=*&${query(filter)}&order=${KEYS[table].join(',')}&limit=1000&offset=${off}`, {}, t);
      out.push(...page); if (page.length < 1000) return out;
    }
  }
  /* pending offline changes are shown on top of saved data */
  function overlay(table, rows, filter) {
    outbox().filter(o => session && o.uid === session.uid && o.table === table).forEach(o => {
      if (o.type === 'save') o.rows.filter(r => match(r, filter)).forEach(r => { const i = rows.findIndex(x => same(table, x, r)); i < 0 ? rows.push({ ...r }) : rows[i] = { ...rows[i], ...r }; });
      if (o.type === 'remove') rows = rows.filter(r => !match(r, o.filter));
    });
    return rows;
  }
  const ck = (table, filter) => `mm_cache_${session && session.uid}_${table}_${JSON.stringify(filter)}`;
  async function list(table, filter = {}) {
    if (demo) return select(table, filter);
    try { const rows = await select(table, filter); LS.set(ck(table, filter), rows); api.offline = false; return overlay(table, rows, filter); }
    catch (e) { const c = LS.get(ck(table, filter), null); if (!(e instanceof NetError) || !c) throw e; api.offline = true; return overlay(table, c, filter); }
  }
  /* instant: saved copy only (null if never loaded) */
  function peek(table, filter = {}) {
    if (demo) return demoRows(table, filter);
    if (!session) return null;
    const c = LS.get(ck(table, filter), null);
    return c ? overlay(table, c, filter) : null;
  }
  const clearCache = () => LS.keys('mm_cache_').forEach(LS.del);

  /* Google Sheet / Drive (Apps Script Web app) */
  let pingTimer = null; const pingMonths = new Set();
  function ping(m) {
    if (demo || !SYNC) return;
    if (m) pingMonths.add(m);
    clearTimeout(pingTimer);
    pingTimer = setTimeout(() => { const months = [...pingMonths]; pingMonths.clear(); script({ action: 'sync', months }).catch(() => {}); }, 2000);
  }
  async function script(body) {
    let r;
    try { r = await fetch(SYNC, { method: 'POST', body: JSON.stringify(body) }); }
    catch (e) { throw new Error('Could not reach Google. Check internet and the Web app URL.'); }
    const t = await r.text(); let j = null;
    try { j = JSON.parse(t); } catch (e) {}
    if (!j) throw new Error('Google script did not answer. Check that it is deployed with access "Anyone".');
    if (!j.ok) throw new Error(j.error || 'Google script error');
    return j;
  }

  const api = {
    demo, offline: false, syncEnabled: !demo && !!SYNC, uuid, list, peek, flush, clearCache,
    pending: () => demo || !session ? 0 : outbox().filter(o => o.uid === session.uid).length,
    save: (table, rows) => write({ type: 'save', table, rows: [].concat(rows) }),
    patch: (table, filter, patch) => write({ type: 'patch', table, filter, patch }),
    remove: (table, filter) => write({ type: 'remove', table, filter }),
    session: () => demo ? (LS.get('mm_demo_in', false) ? { uid: 'demo', email: 'manager@demo.local' } : null) : session,
    async signIn(email, password) {
      if (demo) { LS.set('mm_demo_in', true); return; }
      keep(await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
    },
    async signUp(name, email, password) {
      if (demo) throw new Error('Sign up works after Supabase is connected. In the demo, press Sign in.');
      const d = await http('/auth/v1/signup', { method: 'POST', body: { email, password, data: { name } } });
      if (d.access_token) keep(d);
      return !!d.access_token;
    },
    async checkPassword(email, password) { keep(await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
    async updateUser(attrs) { return http('/auth/v1/user', { method: 'PUT', body: attrs }, await token()); },
    signOut() { LS.del('mm_demo_in'); clearCache(); setSession(null); },
    async profile() { const s = api.session(); return (await list('profiles', { id: s.uid }))[0] || { id: s.uid, email: s.email, role: 'pending' }; },
    peekProfile() { const s = api.session(); const r = s && peek('profiles', { id: s.uid }); return r && r[0] || null; },
    async backup(months) { return script({ action: 'backup', months, token: await token() }); },
    resetDemo() { LS.del('mm_demo'); mem = null; }
  };
  window.Store = api;
})();
