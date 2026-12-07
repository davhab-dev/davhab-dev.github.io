'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync(new URL('../index.html', 'file://' + __filename), 'utf8');

function extractFunction(name) {
  const marker = 'function ' + name + '(';
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, 'missing production function: ' + name);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    if (html[i] === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error('unclosed function: ' + name);
}

const production = new Function(
  'const MAX_AMOUNT=100000000;\n' +
  html.match(/const PAYROLL_BY_YEAR\s*=\s*\{[\s\S]*?\}\s*;/)[0] + '\n' +
  extractFunction('pragueYear') + '\n' +
  extractFunction('payrollYear') + '\n' +
  extractFunction('childCredit') + '\n' +
  extractFunction('calc') + '\n' +
  extractFunction('reverse') + '\n' +
  'return { childCredit, calc, reverse, pragueYear, payrollYear };'
)();

const legacyCalc = (gross, options) => production.calc(gross, options, 2026);
const legacyReverse = (net, options) => production.reverse(net, options, 2026);
const standard = { credit: true, children: 0, ztppChildren: 0, invalidity: 0, ztpp: false };
const noCredits = { ...standard, credit: false };

test('child tax credit follows birth order and doubles ZTP/P child amount', () => {
  assert.equal(production.childCredit(1, 0), 1267);
  assert.equal(production.childCredit(2, 0), 3127);
  assert.equal(production.childCredit(3, 1), 7767);
  assert.equal(production.childCredit(3, 3), 10894);
  assert.equal(production.childCredit(0, 5), 0);
});

test('gross-to-net basic payroll arithmetic', () => {
  const result = legacyCalc(10000, noCredits);
  assert.equal(result.social, 710);
  assert.equal(result.health, 450);
  assert.equal(result.taxBase, 10000);
  assert.equal(result.taxBeforeCredit, 1500);
  assert.equal(result.net, 7340);
});

test('taxpayer credit reduces tax but never below zero', () => {
  const result = legacyCalc(10000, standard);
  assert.equal(result.taxAfterPersonal, 0);
  assert.equal(result.net, 8840);
});

test('child credit creates eligible monthly bonus at gross threshold', () => {
  const result = legacyCalc(20000, { ...standard, children: 1 });
  assert.equal(result.taxBonus, 837);
  assert.equal(result.net, 18517);
  assert.equal(legacyCalc(11199, { ...standard, children: 1 }).bonusEligible, false);
  assert.equal(legacyCalc(11200, { ...standard, children: 1 }).bonusEligible, true);
});

test('higher tax rate applies above 2026 monthly threshold', () => {
  const below = legacyCalc(146800, noCredits);
  const above = legacyCalc(146901, noCredits);
  assert.equal(below.taxBase, 146800);
  assert.equal(above.taxBase, 147000);
  assert.equal(above.taxBeforeCredit, 22058);
});

test('net-to-gross returns the lowest gross amount meeting target net', () => {
  const target = 15000;
  const result = legacyReverse(target, standard);
  assert.ok(result.net >= target);
  assert.ok(legacyCalc(result.gross - 1, standard).net < target);
});

test('reverse calculation rejects non-finite and unsupported targets', () => {
  assert.equal(legacyReverse(Infinity, standard), null);
  assert.equal(legacyReverse(100000001, standard), null);
});

test('UI rejects unsupported amounts before reverse calculation', () => {
  assert.match(html, /id="amount"[^>]*max="100000000"/);
  assert.match(html, /if\(raw>MAX_AMOUNT\)/);
  assert.match(html, /const MAX_AMOUNT=100000000/);
});

test('new rules start exactly at midnight in Prague', () => {
  const localYear = (iso) => production.payrollYear(production.pragueYear(new Date(iso)));
  assert.equal(localYear('2026-12-31T22:59:59.999Z'), 2026);
  assert.equal(localYear('2026-12-31T23:00:00.000Z'), 2027);
  assert.equal(production.pragueYear(new Date('2027-12-31T23:00:00Z')), 2028);
});

test('2027 higher-rate boundary, tax rounding and 2026 comparison', () => {
  assert.equal(production.calc(154900, noCredits, 2027).taxBeforeCredit, 23235);
  assert.equal(production.calc(154901, noCredits, 2027).taxBase, 155000);
  assert.equal(production.calc(155000, noCredits, 2027).taxBeforeCredit, 23251);
  assert.equal(production.calc(150000, noCredits, 2027).taxBeforeCredit, 22500);
  assert.equal(legacyCalc(150000, noCredits).taxBeforeCredit, 22748);
});

test('2027 child bonus starts at CZK 12,450', () => {
  const opts = { ...standard, children: 1 };
  assert.equal(production.calc(12449, opts, 2027).taxBonus, 0);
  assert.equal(production.calc(12450, opts, 2027).taxBonus, 1267);
  assert.equal(legacyCalc(12449, opts).taxBonus, 1267);
});

test('student credit applies only in 2027 and cannot make tax negative', () => {
  const opts = { ...standard, student: true };
  assert.equal(legacyCalc(40000, opts).studentCredit, 0);
  assert.equal(production.calc(40000, opts, 2027).net - production.calc(40000, standard, 2027).net, 335);
  assert.equal(production.calc(10000, opts, 2027).studentCredit, 0);
  assert.equal(production.calc(18000, opts, 2027).studentCredit, 130);
});

test('2027 net-to-gross uses the selected rules with student credit and child bonus', () => {
  for (const [target, opts] of [
    [15000, { ...standard, children: 1, student: true }],
    [11500, { ...standard, children: 1 }],
    [132600, noCredits],
  ]) {
    const result = production.reverse(target, opts, 2027);
    assert.ok(result.net >= target);
    assert.ok(production.calc(result.gross - 1, opts, 2027).net < target);
  }
  assert.notEqual(production.reverse(11500, { ...standard, children: 1 }, 2027).gross,
    legacyReverse(11500, { ...standard, children: 1 }).gross);
});
