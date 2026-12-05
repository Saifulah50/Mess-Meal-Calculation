/* Mess Meal: Google Sheet live sync + Google Drive backup (Excel + PDF).
   This Apps Script project needs 2 files: "Calc" (paste the whole calc.js) and "Code" (this file).
   Script properties needed: SUPABASE_URL, SUPABASE_KEY, BOT_EMAIL, BOT_PASSWORD. Then run setup() once. */
const PROPS = PropertiesService.getScriptProperties();
const TZ = 'Asia/Dhaka';
const FOLDER = 'Mess Meal Backups';
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function setup() {
  const miss = ['SUPABASE_URL', 'SUPABASE_KEY', 'BOT_EMAIL', 'BOT_PASSWORD'].filter(k => !PROPS.getProperty(k));
  if (miss.length) throw new Error('Add these in Project Settings > Script properties first: ' + miss.join(', '));
  PROPS.setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('nightly').timeBased().everyDays(1).atHour(23).inTimezone(TZ).create();
  ScriptApp.newTrigger('syncOpenMonths').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('morning').timeBased().everyDays(1).atHour(8).inTimezone(TZ).create();
  CacheService.getScriptCache().remove('bot_token');
  const r = syncNow_(null);
  Logger.log('Setup OK. Synced: ' + r + '. Folder: ' + folder_().getUrl() + '. Next: Deploy > New deployment > Web app.');
}

/* ---------- Supabase ---------- */
function call_(method, path, token, body) {
  const url = (PROPS.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, ''), key = (PROPS.getProperty('SUPABASE_KEY') || '').trim();
  if (!url || !key) throw new Error('Script properties SUPABASE_URL / SUPABASE_KEY are missing');
  const opt = { method: method, muteHttpExceptions: true, headers: { apikey: key } };
  if (token) opt.headers.Authorization = 'Bearer ' + token;
  if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  const r = UrlFetchApp.fetch(url + path, opt), code = r.getResponseCode(), text = r.getContentText();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) {}
  if (code >= 300) throw new Error('Supabase ' + code + ': ' + ((data && (data.msg || data.message || data.error_description)) || text.slice(0, 200)));
  return data;
}
function botToken_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('bot_token');
  if (hit) return hit;
  const d = call_('post', '/auth/v1/token?grant_type=password', null, { email: PROPS.getProperty('BOT_EMAIL'), password: PROPS.getProperty('BOT_PASSWORD') });
  cache.put('bot_token', d.access_token, Math.max(60, Math.min(3000, d.expires_in - 300)));
  return d.access_token;
}
function rows_(table, q, t) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const page = call_('get', '/rest/v1/' + table + '?select=*' + (q ? '&' + q : '') + '&limit=1000&offset=' + off, t);
    out.push.apply(out, page); if (page.length < 1000) return out;
  }
}
function allMonths_(t) {
  const info = rows_('months', 'order=month', t);
  if (!info.length && !rows_('members', 'limit=1', t).length) throw new Error('Sheet Sync login sees no data. Give it "Viewer" access in the app.');
  return info;
}
function loadMonths_(months, t, info) {
  const inq = 'month=in.(' + months.join(',') + ')';
  const members = rows_('members', 'order=sort,name', t), mm = rows_('month_members', inq, t);
  const ex = rows_('expenses', inq, t), bz = rows_('bazar', inq + '&order=date', t), ml = rows_('meals', inq, t), st = rows_('settlements', inq, t);
  return months.map(m => {
    const ids = mm.filter(x => x.month === m).map(x => x.member_id), i = info.filter(x => x.month === m)[0];
    return { month: m, closed: !!(i && i.closed), members: members.filter(x => ids.indexOf(x.id) >= 0),
      bazar: bz.filter(x => x.month === m), meals: ml.filter(x => x.month === m),
      expenses: ex.filter(x => x.month === m).sort((a, b) => b.amount - a.amount),
      settled: st.filter(x => x.month === m).reduce((o, x) => (o[x.member_id] = true, o), {}) };
  });
}

/* ---------- writing a report into a sheet tab ---------- */
function writeTab_(ss, tabName, rep) {
  const g = Calc.layout(rep);
  let sh = ss.getSheetByName(tabName);
  if (sh) sh.clear(); else sh = ss.insertSheet(tabName, ss.getSheets().length);
  const w = Math.max.apply(null, [1].concat(g.rows.map(r => r.length))), bold = {};
  g.bold.forEach(i => bold[i] = true);
  const vals = [], fmts = [], weights = [];
  g.rows.forEach((r, i) => {
    const v = [], f = [], b = [];
    for (let j = 0; j < w; j++) {
      const c = r[j];
      if (c && typeof c === 'object') { v.push(c.m); f.push('0.00'); }
      else if (typeof c === 'number') { v.push(c); f.push(c % 1 ? '0.0#' : '0'); }
      else { v.push(c == null ? '' : String(c)); f.push('@'); }
      b.push(bold[i] ? 'bold' : 'normal');
    }
    vals.push(v); fmts.push(f); weights.push(b);
  });
  const rg = sh.getRange(1, 1, vals.length, w);
  rg.setNumberFormats(fmts); rg.setValues(vals); rg.setFontWeights(weights);
  sh.getRange(1, 1).setFontSize(14);
  sh.setColumnWidths(1, w, 130);
  return sh;
}
function stampedRep_(d) {
  const rep = Calc.report(d);
  rep.subtitle = rep.subtitle + '  |  Auto-made by Mess Meal app, do not edit (changes are overwritten)  |  Updated ' + Utilities.formatDate(new Date(), TZ, 'dd MMM yyyy HH:mm');
  return rep;
}

/* ---------- live sheet sync ---------- */
function syncOpenMonths() { syncNow_(null); }
function syncNow_(extra) {
  const lock = LockService.getScriptLock(), cache = CacheService.getScriptCache();
  if (!lock.tryLock(1000)) { cache.put('dirty', '1', 600); return 'queued'; }
  try {
    let done = [];
    for (let round = 0; round < 3; round++) {
      cache.remove('dirty');
      const t = botToken_(), info = allMonths_(t), have = info.map(x => x.month);
      let list = info.filter(x => !x.closed).map(x => x.month);
      if (have.length) list.push(have[have.length - 1]);
      (extra || []).forEach(m => { if (have.indexOf(m) >= 0) list.push(m); });
      list = list.filter((m, i) => list.indexOf(m) === i);
      if (list.length) {
        const ss = SpreadsheetApp.openById(PROPS.getProperty('SHEET_ID'));
        loadMonths_(list, t, info).forEach(d => writeTab_(ss, 'App ' + Calc.monthLabel(d.month), stampedRep_(d)));
      }
      done = list; extra = null;
      if (!cache.get('dirty')) break;
    }
    return done.join(', ') || 'nothing yet';
  } finally { lock.releaseLock(); }
}

/* ---------- Drive backup ---------- */
function folder_() {
  const id = PROPS.getProperty('FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const it = DriveApp.getFoldersByName(FOLDER), f = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
  PROPS.setProperty('FOLDER_ID', f.getId());
  return f;
}
function backup_(months) {
  const t = botToken_(), info = allMonths_(t), have = info.map(x => x.month);
  months = months.filter(m => have.indexOf(m) >= 0);
  if (!months.length) throw new Error('No such month');
  const base = 'Mess-Meal-' + (months.length === 1 ? months[0] : 'All-Months') + '_' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm');
  const tmp = SpreadsheetApp.create(base);
  try {
    loadMonths_(months, t, info).forEach(d => writeTab_(tmp, Calc.monthLabel(d.month), stampedRep_(d)));
    tmp.deleteSheet(tmp.getSheets()[0]);
    SpreadsheetApp.flush();
    const tok = ScriptApp.getOAuthToken(), get = q => {
      const r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?' + q, { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error('Export failed (' + r.getResponseCode() + ')');
      return r.getBlob();
    };
    const f = folder_();
    f.createFile(get('format=xlsx').setName(base + '.xlsx'));
    f.createFile(get('format=pdf&size=A4&portrait=true&fitw=true&gridlines=false&sheetnames=true&printtitle=false&pagenum=CENTER').setName(base + '.pdf'));
    return { files: [base + '.xlsx', base + '.pdf'], folderUrl: f.getUrl() };
  } finally { DriveApp.getFileById(tmp.getId()).setTrashed(true); }
}
/* every night 23:00-24:00 Dhaka: on the last day of the month, back it up */
function nightly() {
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), tomorrow = Utilities.formatDate(new Date(now.getTime() + 86400000), TZ, 'yyyy-MM-dd');
  try { syncNow_(null); } catch (e) { Logger.log('sync: ' + e); }
  const m = today.slice(0, 7);
  let y = +m.slice(0, 4), n = +m.slice(5) - 1; if (!n) { n = 12; y--; }
  const prev = y + '-' + ('0' + n).slice(-2), jobs = [];
  if (tomorrow.slice(0, 7) !== m) jobs.push(m);                 // last day of the month
  if (!PROPS.getProperty('auto_' + prev)) jobs.push(prev);      // catch-up if last month was missed
  jobs.forEach(mon => {
    try { backup_([mon]); PROPS.setProperty('auto_' + mon, today); }
    catch (e) { if (/No such month/.test(e.message)) PROPS.setProperty('auto_' + mon, 'none'); Logger.log('backup ' + mon + ': ' + e); }
  });
}

/* every morning 8-9 AM Dhaka: email the sheet owner about bills due soon and today's bazar duty */
function morning() {
  const t = botToken_(), today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), m = today.slice(0, 7), dd = +today.slice(8);
  const last = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), lines = [];
  let bills = [], paid = [];
  try { bills = rows_('bills', 'active=eq.true&order=due_day', t); paid = rows_('bill_paid', 'month=eq.' + m, t).map(x => x.bill_id); } catch (e) { Logger.log('bills: ' + e); }
  bills.filter(b => paid.indexOf(b.id) < 0).forEach(b => {
    const due = Math.min(b.due_day, last), diff = due - dd;
    if (diff <= 3) lines.push('Bill: ' + b.title + (b.amount ? ' (' + Number(b.amount).toFixed(2) + ' tk)' : '') + ' - ' + (diff < 0 ? 'OVERDUE ' + (-diff) + ' day(s)' : diff === 0 ? 'due TODAY' : 'due in ' + diff + ' day(s)') + ', ' + due + '/' + m.slice(5));
  });
  try {
    const duty = rows_('bazar_duty', 'date=eq.' + today, t);
    if (duty.length) { const mem = rows_('members', 'id=eq.' + duty[0].member_id, t); lines.push("Today's bazar duty: " + (mem[0] ? mem[0].name : '?')); }
  } catch (e) { Logger.log('duty: ' + e); }
  if (!lines.length) return 'nothing to send';
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Mess Meal reminder ' + today, lines.join('\n') + '\n\nMark bills as paid in the app (More > Bills) to stop the reminder.');
  return lines.join(' | ');
}

/* ---------- Web app (called by the Mess Meal app) ---------- */
function doPost(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const months = (b.months || []).filter(m => MONTH_RE.test(m)).slice(0, 120);
    if (b.action === 'sync') return out_({ ok: true, synced: syncNow_(months) });
    if (b.action === 'backup') {
      if (!b.token) throw new Error('Not signed in');
      const u = call_('get', '/auth/v1/user', b.token);
      const p = call_('get', '/rest/v1/profiles?select=role&id=eq.' + encodeURIComponent(u.id), b.token);
      if (!p.length || p[0].role !== 'manager') throw new Error('Only the manager can make a backup');
      return out_(Object.assign({ ok: true }, backup_(months)));
    }
    throw new Error('Unknown action');
  } catch (err) { return out_({ ok: false, error: String(err && err.message || err) }); }
}
function doGet() { return out_({ ok: true, app: 'Mess Meal sync is running' }); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
