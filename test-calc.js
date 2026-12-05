// Run: node test-calc.js   (checks the formulas against the October 2026 sheet)
const { calculate, money } = require('./calc.js');
const people = [['Saiful', 37, 2065], ['Tarek', 22, 2520], ['Sagor', 47, 3885], ['Atif', 36, 3455]];
const r = calculate({ members: people.map(p => ({ id: p[0], name: p[0] })),
  meals: people.map(p => ({ member_id: p[0], count: p[1] })), bazar: people.map(p => ({ member_id: p[0], amount: p[2] })),
  expenses: [8100, 1000, 2800, 1500, 150].map(a => ({ amount: a })) });
const got = r.rows.map(x => money(x.net)).join(' ');
const want = '4429.72 2715.04 3449.51 2955.74';
console.log('rate', money(r.mealRate), '| final', got, '| total', money(r.totalNet));
if (got !== want || money(r.totalNet) !== '13550.00') { console.error('MISMATCH, expected ' + want); process.exit(1); }
console.log('OK: matches the sheet');
