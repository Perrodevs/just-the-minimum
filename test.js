import assert from 'node:assert/strict';
import { simulate, minimum, paymentFor } from './src/calc.js';

const near = (a, b, e = 0.01) => assert(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const card = { debt: 6610, rate: 22.36, floor: 40 };

near(minimum(3000, 21, 40), 82.5); // $30 + $52.50 of interest
near(minimum(600, 21, 35), 35);    // the floor wins

const min = simulate(card);
near(min.paid, card.debt + min.cost);
near(min.principals.at(-1), card.debt);

const r = 0.2236 / 12, fixed = simulate({ ...card, payment: 190 });
assert.equal(fixed.months, Math.ceil(-Math.log(1 - 6610 * r / 190) / Math.log(1 + r)));
assert(fixed.months < min.months && fixed.cost < min.cost);

assert.equal(simulate({ ...card, payment: Math.ceil(paymentFor(6610, 22.36, 36)) }).months, 36);
near(simulate({ ...card, rate: 0 }).cost, 0);
assert(simulate({ ...card, payment: 100 }).never);
console.log(`OK. Minimum: ${min.months} months, $${Math.round(min.paid)}. $190 fixed: ${fixed.months} months, $${Math.round(fixed.paid)}. 36 months: $${paymentFor(6610, 22.36, 36).toFixed(2)}`);
