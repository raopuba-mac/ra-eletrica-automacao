import test from 'node:test';
import assert from 'node:assert/strict';
import { todayFinancialIso, financialDayMs, parseFinancialAmount, validFinancialAmount } from '../src/lib/financialIntegrity.js';
test('Brazilian date at midnight UTC and month boundary', () => {
  assert.equal(todayFinancialIso(new Date('2027-01-01T01:00:00Z')), '2026-12-31');
  assert.equal(todayFinancialIso(new Date('2026-12-12T03:00:00Z')), '2026-12-12');
  assert.equal(financialDayMs('2026-12-12'), Date.UTC(2026, 11, 12));
  assert.throws(() => financialDayMs('2026-02-30'));
});
test('money accepts complete valid amounts only', () => {
  assert.equal(parseFinancialAmount('1.500,00'), 1500);
  assert.equal(parseFinancialAmount('1500.50'), 1500.5);
  assert.equal(parseFinancialAmount('0,01'), 0.01);
  for (const value of ['0', '-1', '1.234', '12abc', 'Infinity', '1,234']) assert.ok(Number.isNaN(parseFinancialAmount(value)));
  assert.equal(validFinancialAmount(12.345), false);
});
