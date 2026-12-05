/* All money rules live here. To change a formula, edit only this file. */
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
    const totalNet = sum(rows.map(r => r.net));
    const warnings = [];
    if (totalBazar > 0 && totalMeals === 0) warnings.push('Bazar is entered but there are no meals yet, so the meal rate is 0.');
    if (n === 0) warnings.push('No members are selected for this month.');
    return { totalBazar, totalMeals, totalOther, mealRate, otherShare, rows, totalNet, warnings };
  }
  const money = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  const status = v => v >= 0.005 ? 'Will pay' : v <= -0.005 ? 'Will receive' : 'Settled';
  const api = { calculate, money, status };
  if (typeof module !== 'undefined') module.exports = api; else root.Calc = api;
})(this);
