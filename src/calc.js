// One card, no new purchases, month by month.
// Most large US issuers ask for the greater of a dollar floor and
// 1% of the balance plus that month's interest.
export function minimum(balance, rate, floor) {
  return Math.max(balance * 0.01 + balance * (rate / 1200), floor);
}

/** payment: a fixed monthly amount, or null to pay only the minimum. */
export function simulate({ debt, rate, floor, payment = null }) {
  let balance = debt, paid = 0, cost = 0;
  const costs = [], principals = [];
  while (balance > 0.005 && costs.length < 1200) {
    const charge = balance * (rate / 1200);
    const pay = Math.min(balance + charge, payment ?? minimum(balance, rate, floor));
    if (pay <= charge) return { never: true, months: Infinity, cost: Infinity, paid: Infinity, costs, principals };
    balance += charge - pay;
    paid += pay;
    cost += charge;
    costs.push(cost);
    principals.push(debt - balance);
  }
  return { months: costs.length, paid, cost, costs, principals, first: minimum(debt, rate, floor) };
}

/** The fixed payment that clears the balance in n months. */
export function paymentFor(debt, rate, n) {
  const r = rate / 1200;
  return r ? debt * r / (1 - (1 + r) ** -n) : debt / n;
}
