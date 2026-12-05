/* Shared logic for the app (browser) AND the Google Apps Script (copy this whole file as "Calc").
   All money rules live in calculate(). To change a formula, edit only the FORMULA lines. */
(function (root) {
  const num = v => Number(v) || 0;
  const sum = a => a.reduce((s, v) => s + num(v), 0);

  function calculate(d) {
    // d = { members:[{id,name}], bazar:[{member_id,amount}], meals:[{member_id,count}], expenses:[{title,amount}] }
    const totalBazar = sum(d.bazar.map(b => b.amount));
    const totalMeals = sum(d.meals.map(m => m.count));
    const totalOther = sum(d.expenses.map(e => e.amount));
    const n = d.members.length;

    const mealRate = totalMeals > 0 ? totalBazar / totalMeals : 0;   // FORMULA 1: meal rate
    const otherShare = n > 0 ? totalOther / n : 0;                   // FORMULA 2: other cost per head

    const rows = d.members.map(m => {
      const meals = sum(d.meals.filter(x => x.member_id === m.id).map(x => x.count));
      const bazar = sum(d.bazar.filter(x => x.member_id === m.id).map(x => x.amount));
      const mealCost = meals * mealRate;                             // FORMULA 3: meal cost
      const net = mealCost + otherShare - bazar;                     // FORMULA 4: final (+ pays, - receives)
      return { id: m.id, name: m.name, meals, bazar, mealCost, otherShare, net };
    });
    const totalNet = sum(rows.map(r => r.net)), totalMealCost = sum(rows.map(r => r.mealCost));
    const warnings = [];
    if (totalBazar > 0 && totalMeals === 0) warnings.push('Bazar is entered but there are no meals yet, so the meal rate is 0.');
    if (n === 0) warnings.push('No members are selected for this month.');
    return { totalBazar, totalMeals, totalOther, mealRate, otherShare, rows, totalNet, totalMealCost, warnings };
  }
  const money = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  const status = v => v >= 0.005 ? 'Will pay' : v <= -0.005 ? 'Will receive' : 'Settled';

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthLabel = m => FULL[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const dayLabel = d => d.slice(8, 10) + ' ' + MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
  const M = v => ({ m: Math.round(num(v) * 100) / 100 });           // money cell
  const N = v => Math.round(num(v) * 100) / 100;                      // plain number cell

  /* Report used by the PDF, the Excel backup and the Google Sheet tab. */
  function report(d) {
    // d = { month, closed, members, bazar, meals, expenses }
    const c = calculate(d), S = [];
    const st = d.settled;   // optional { member_id: true } from the settle-up list
    S.push({ title: 'Final settlement (BDT)', head: ['Name', 'Meals', 'Meal cost', 'Other share', 'Bazar paid', 'Amount', 'Status'].concat(st ? ['Settled'] : []),
      widths: st ? [18, 8, 13, 13, 13, 12, 13, 10] : [20, 9, 14, 14, 14, 13, 16],
      rows: c.rows.map(r => [r.name, N(r.meals), M(r.mealCost), M(r.otherShare), M(r.bazar), M(Math.abs(r.net)), status(r.net)].concat(st ? [st[r.id] ? 'Yes' : 'No'] : [])),
      foot: ['Total', N(c.totalMeals), M(c.totalMealCost), M(c.totalOther), M(c.totalBazar), M(c.totalNet), 'Net'].concat(st ? [''] : []) });
    S.push({ title: 'Month totals', head: ['Item', 'Value'], widths: [60, 40],
      rows: [['Total bazar', M(c.totalBazar)], ['Total meals', N(c.totalMeals)], ['Meal rate', M(c.mealRate)], ['Total other cost', M(c.totalOther)], ['Other cost per person', M(c.otherShare)]] });
    S.push({ title: 'Other costs', head: ['Cost', 'Amount'], widths: [60, 40], rows: d.expenses.map(e => [e.title, M(e.amount)]), foot: ['Total', M(c.totalOther)] });
    c.rows.forEach(r => {
      const list = d.bazar.filter(b => b.member_id === r.id).slice().sort((a, b) => a.date.localeCompare(b.date));
      S.push({ title: r.name + ': bazar', head: ['Date', 'Note', 'Amount'], widths: [25, 55, 20], rows: list.map(b => [dayLabel(b.date), b.note || '', M(b.amount)]), foot: ['Total', '', M(r.bazar)] });
    });
    const dates = Array.from(new Set(d.meals.map(m => m.date))).sort();
    for (let i = 0; i < d.members.length; i += 6) {
      const g = d.members.slice(i, i + 6);
      S.push({ title: 'Daily meals', head: ['Date'].concat(g.map(m => m.name)), widths: [20].concat(g.map(() => 80 / g.length)),
        rows: dates.map(dt => [dayLabel(dt)].concat(g.map(m => { const x = d.meals.find(y => y.date === dt && y.member_id === m.id); return x ? N(x.count) : '-'; }))),
        foot: ['Total'].concat(g.map(m => N(c.rows.find(r => r.id === m.id).meals))) });
    }
    return { title: 'Mess Meal Report: ' + monthLabel(d.month), subtitle: d.closed ? 'Month closed' : 'Month open (not final)', sheet: monthLabel(d.month), sections: S, calc: c };
  }
  /* Report as a grid of rows (for Excel and Google Sheets). */
  function layout(rep) {
    const rows = [[rep.title], [rep.subtitle], []], bold = [0];
    rep.sections.forEach(s => {
      bold.push(rows.length); rows.push([s.title]);
      bold.push(rows.length); rows.push(s.head.slice());
      s.rows.forEach(r => rows.push(r.slice()));
      if (!s.rows.length) rows.push(['(none)']);
      if (s.foot) { bold.push(rows.length); rows.push(s.foot.slice()); }
      rows.push([]);
    });
    return { rows, bold };
  }
  /* Personal wallet month (entries of one person; messCost added as an automatic expense if given) */
  function wallet(entries, messCost) {
    const inc = {}, exp = {};
    entries.forEach(e => { const t = e.kind === 'income' ? inc : exp; t[e.category] = (t[e.category] || 0) + num(e.amount); });
    if (messCost > 0) exp['Mess (auto)'] = (exp['Mess (auto)'] || 0) + messCost;
    const income = sum(Object.values(inc)), spent = sum(Object.values(exp)), left = income - spent;
    return { inc, exp, income, spent, left, saving: income > 0 ? left / income * 100 : 0 };
  }
  function walletReport(owner, month, entries, messCost) {
    const w = wallet(entries, messCost), sorted = o => Object.keys(o).sort((a, b) => o[b] - o[a]);
    return { title: 'My Wallet: ' + owner + ', ' + monthLabel(month), subtitle: 'Private wallet report', sheet: monthLabel(month), sections: [
      { title: 'Summary', head: ['Item', 'Amount'], widths: [60, 40], rows: [['Income', M(w.income)], ['Spent', M(w.spent)], ['Left', M(w.left)], ['Saving %', N(w.saving)]] },
      { title: 'Income', head: ['Category', 'Amount'], widths: [60, 40], rows: sorted(w.inc).map(k => [k, M(w.inc[k])]), foot: ['Total', M(w.income)] },
      { title: 'Spending by category', head: ['Category', 'Amount', '% of spent'], widths: [50, 25, 25], rows: sorted(w.exp).map(k => [k, M(w.exp[k]), N(w.spent ? w.exp[k] / w.spent * 100 : 0)]), foot: ['Total', M(w.spent), ''] },
      { title: 'All entries', head: ['Date', 'Type', 'Category', 'Note', 'Amount'], widths: [18, 12, 22, 30, 18],
        rows: entries.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => [dayLabel(e.date), e.kind === 'income' ? 'Income' : 'Expense', e.category, e.note || '', M(e.amount)]) }
    ] };
  }
  const api = { calculate, money, status, report, layout, monthLabel, dayLabel, wallet, walletReport };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
