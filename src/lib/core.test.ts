import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePercentChange,
  calculateSharePercent,
  minorToInputString,
  parseAmountToMinor,
  sumMinor,
} from './money';
import {
  buildMonthCalendarGrid,
  getNextMonth,
  getPreviousMonth,
  getWeekRange,
  isValidDateKey,
} from './dates';
import {
  buildExpensesCsv,
  computeCategoryBreakdown,
  computeMonthlySummary,
  computeSummaryTotals,
  escapeCsvCell,
} from './analytics';
import { auditBackupDuplicates, validateBackupPayload } from './backup';
import {
  validateAge,
  validateFullName,
  validatePassword,
  validatePasswordMatch,
  validateProfilePasswordFields,
} from './validation';
import {
  attachPasswordToSecurity,
  createAccountSecurity,
  createPinSecurity,
  decryptJsonRecord,
  encryptJsonRecord,
  rotatePassword,
  rotatePin,
  verifyPasswordAndUnlock,
  verifyPinAndUnlock,
} from './crypto';
import { Category, Expense } from '../types';

test('parseAmountToMinor validates strictly and avoids float drift', () => {
  assert.deepEqual(parseAmountToMinor('1200', 'INR'), { ok: true, value: 120000 });
  assert.deepEqual(parseAmountToMinor('1,200.50', 'INR'), { ok: true, value: 120050 });
  assert.deepEqual(parseAmountToMinor('0.1', 'USD'), { ok: true, value: 10 });
  assert.deepEqual(parseAmountToMinor('0.2', 'USD'), { ok: true, value: 20 });
  assert.equal(sumMinor([10, 20]), 30); // Exact 0.30, no 0.30000000000000004!
  assert.deepEqual(parseAmountToMinor('500', 'JPY'), { ok: true, value: 500 });
  assert.equal(parseAmountToMinor('500.5', 'JPY').ok, false);
  assert.equal(parseAmountToMinor('0', 'INR').ok, false);
  assert.equal(parseAmountToMinor('-100', 'INR').ok, false);
  assert.equal(parseAmountToMinor('abc', 'INR').ok, false);
  assert.equal(parseAmountToMinor('10.123', 'INR').ok, false);
  assert.equal(minorToInputString(120050, 'INR'), '1200.5');
  assert.equal(minorToInputString(120000, 'INR'), '1200');
});

test('PRD QA Expense Calculation scenario matches exact totals', () => {
  const cat: Category = {
    id: 'cat_food',
    name: 'Food',
    icon: 'Utensils',
    color: '#10B981',
    archived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  let expenses: Expense[] = [
    {
      id: 'e1',
      amountMinor: 120000, // ₹1,200
      currency: 'INR',
      categoryId: cat.id,
      date: '2026-12-15',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    },
    {
      id: 'e2',
      amountMinor: 80000, // ₹800
      currency: 'INR',
      categoryId: cat.id,
      date: '2026-12-16',
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
    },
    {
      id: 'e3',
      amountMinor: 50000, // ₹500
      currency: 'INR',
      categoryId: cat.id,
      date: '2026-12-16',
      createdAt: '2026-12-16T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    },
  ];

  // Expected: ₹2,500
  let totals = computeSummaryTotals(expenses, 'INR', 1, '2026-12-16');
  assert.equal(totals.allTime, 250000);
  assert.equal(totals.month, 250000);
  assert.equal(totals.today, 130000);

  // Delete ₹800 -> Expected: ₹1,700
  expenses = expenses.filter((e) => e.id !== 'e2');
  totals = computeSummaryTotals(expenses, 'INR', 1, '2026-12-16');
  assert.equal(totals.allTime, 170000);
  assert.equal(totals.month, 170000);

  // Change ₹500 to ₹1,000 -> Expected: ₹2,200
  expenses = expenses.map((e) => (e.id === 'e3' ? { ...e, amountMinor: 100000 } : e));
  totals = computeSummaryTotals(expenses, 'INR', 1, '2026-12-16');
  assert.equal(totals.allTime, 220000);
  assert.equal(totals.month, 220000);

  // Ensure different currencies are never silently combined
  expenses.push({
    id: 'e_usd',
    amountMinor: 5000,
    currency: 'USD',
    categoryId: cat.id,
    date: '2026-12-16',
    createdAt: '2026-12-16T13:00:00.000Z',
    updatedAt: '2026-12-16T13:00:00.000Z',
  });
  totals = computeSummaryTotals(expenses, 'INR', 1, '2026-12-16');
  assert.equal(totals.allTime, 220000);
});

test('Monthly tracker comparison matches PRD example and handles year boundaries', () => {
  const expenses: Expense[] = [
    {
      id: 'nov1',
      amountMinor: 800000, // ₹8,000
      currency: 'INR',
      categoryId: 'c1',
      date: '2026-11-10',
      createdAt: '2026-11-10T10:00:00.000Z',
      updatedAt: '2026-11-10T10:00:00.000Z',
    },
    {
      id: 'dec1',
      amountMinor: 1000000, // ₹10,000
      currency: 'INR',
      categoryId: 'c1',
      date: '2026-12-12',
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z',
    },
  ];
  const cats: Category[] = [
    {
      id: 'c1',
      name: 'Groceries',
      icon: 'ShoppingBasket',
      color: '#10B981',
      archived: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    },
  ];

  const dec = computeMonthlySummary(expenses, cats, 'INR', 2026, 11, ['#10B981'], '2026-12-23');
  assert.equal(dec.totalMinor, 1000000);
  assert.equal(dec.previousTotalMinor, 800000);
  assert.equal(dec.differenceMinor, 200000);
  assert.equal(dec.percentChange, 25);

  // Zero-spending comparison
  assert.equal(calculatePercentChange(1000, 0), null);
  assert.equal(calculatePercentChange(0, 0), 0);
  assert.equal(calculateSharePercent(250, 1000), 25);

  // Year boundaries
  assert.deepEqual(getPreviousMonth(2026, 0), { year: 2025, monthIndex: 11 });
  assert.deepEqual(getNextMonth(2026, 11), { year: 2027, monthIndex: 0 });
  assert.equal(isValidDateKey('2026-02-29'), false);
  assert.equal(isValidDateKey('2024-02-29'), true);
});

test('Week range and calendar grid respect weekStartDay', () => {
  const monWeek = getWeekRange('2026-12-23', 1); // Wednesday
  assert.equal(monWeek.start, '2026-12-21');
  assert.equal(monWeek.end, '2026-12-27');

  const sunWeek = getWeekRange('2026-12-23', 0);
  assert.equal(sunWeek.start, '2026-12-20');
  assert.equal(sunWeek.end, '2026-12-26');

  const grid = buildMonthCalendarGrid(2026, 11, 1);
  assert.equal(grid.length % 7, 0);
  assert.equal(grid.filter((c) => c.inCurrentMonth).length, 31);
});

test('CSV export escapes formula injection and quotes commas cleanly', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('Coffee, Tea'), '"Coffee, Tea"');
  const csv = buildExpensesCsv(
    [
      {
        id: 'e1',
        amountMinor: 25050,
        currency: 'INR',
        categoryId: 'c1',
        date: '2026-12-23',
        title: '=cmd',
        createdAt: '',
        updatedAt: '',
      },
    ],
    [
      {
        id: 'c1',
        name: 'Food',
        icon: 'Utensils',
        color: '#10B981',
        archived: false,
        createdAt: '',
        updatedAt: '',
      },
    ]
  );
  assert.ok(csv.includes("'=cmd"));
  assert.ok(csv.includes('250.50'));
});

test('Backup validation rejects bad payloads and audits duplicate IDs', () => {
  assert.equal(validateBackupPayload(null).ok, false);
  assert.equal(validateBackupPayload({ app: 'Other', schemaVersion: 1 }).ok, false);

  const valid = validateBackupPayload({
    app: 'Expensio',
    schemaVersion: 1,
    exportedAt: '2026-12-23T00:00:00.000Z',
    settings: { currency: 'INR' },
    chartPreferences: { dashboardChart: 'pie' },
    categories: [{ id: 'c1', name: 'Food', icon: 'Utensils', color: '#10B981', archived: false }],
    expenses: [
      { id: 'e1', amountMinor: 10000, currency: 'INR', categoryId: 'c1', date: '2026-12-20' },
      { id: 'e2', amountMinor: 20000, currency: 'INR', categoryId: 'c1', date: '2026-12-21' },
    ],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    const audit = auditBackupDuplicates(
      valid.payload,
      [{ id: 'e1', amountMinor: 10000, currency: 'INR', categoryId: 'c1', date: '2026-12-20', createdAt: '', updatedAt: '' }],
      [],
      new Set()
    );
    assert.deepEqual(audit.duplicateExpenseIds, ['e1']);
    assert.equal(audit.newExpenses.length, 1);
    assert.equal(audit.newExpenses[0].id, 'e2');
  }
});

test('computeCategoryBreakdown handles removed categories safely', () => {
  const breakdown = computeCategoryBreakdown(
    [{ id: 'e1', amountMinor: 5000, currency: 'INR', categoryId: 'missing', date: '2026-12-20', createdAt: '', updatedAt: '' }],
    [],
    ['#10B981']
  );
  assert.equal(breakdown.length, 1);
  assert.equal(breakdown[0].name, 'Removed category');
  assert.equal(breakdown[0].percent, 100);
});

test('Profile & password validators enforce strict rules without defaults', () => {
  assert.equal(validateFullName('').ok, false);
  assert.equal(validateFullName('   ').ok, false);
  assert.deepEqual(validateFullName('  Aarav   Sharma '), { ok: true, value: 'Aarav Sharma' });

  assert.equal(validateAge('').ok, false);
  assert.equal(validateAge('0').ok, false);
  assert.equal(validateAge('-5').ok, false);
  assert.equal(validateAge('25.5').ok, false);
  assert.equal(validateAge('abc').ok, false);
  assert.equal(validateAge('151').ok, false);
  assert.deepEqual(validateAge('28'), { ok: true, value: 28 });

  assert.equal(validatePassword('').ok, false);
  assert.equal(validatePassword('1234567').ok, false);
  assert.equal(validatePassword('12345678').ok, true);

  assert.equal(validatePasswordMatch('secret123', 'secret456').ok, false);
  assert.equal(validatePasswordMatch('secret123', '').ok, false);
  assert.equal(validatePasswordMatch('secret123', 'secret123').ok, true);

  const badForm = validateProfilePasswordFields({
    fullName: '',
    age: '0',
    password: 'short',
    confirmPassword: 'other',
  });
  assert.equal(badForm.ok, false);
  assert.ok(badForm.errors.fullName && badForm.errors.age && badForm.errors.password && badForm.errors.confirmPassword);

  const goodForm = validateProfilePasswordFields({
    fullName: 'Meera Patel',
    age: '31',
    password: 'strong-password-99',
    confirmPassword: 'strong-password-99',
  });
  assert.equal(goodForm.ok, true);
  assert.equal(goodForm.fullName, 'Meera Patel');
  assert.equal(goodForm.age, 31);
});

test('Dual-key password + PIN security preserves encrypted data across migration and rotation', async () => {
  // 1. Legacy user with PIN only
  const { meta: legacyMeta, dek: legacyDek } = await createPinSecurity('1234');
  const encryptedExpense = await encryptJsonRecord(
    'exp_1',
    { amountMinor: 120000, title: 'Groceries' },
    legacyDek
  );

  // 2. Migrate existing user by attaching password to existing DEK
  const migratedMeta = await attachPasswordToSecurity(legacyMeta, legacyDek, 'MySafePass123');
  assert.equal(migratedMeta.hasPassword, true);
  assert.equal(migratedMeta.profileCreated, true);
  // Ensure neither password nor PIN is stored in plaintext
  const metaJson = JSON.stringify(migratedMeta);
  assert.equal(metaJson.includes('MySafePass123'), false);
  assert.equal(metaJson.includes('1234'), false);

  // Both old PIN and new password unlock the SAME DEK and decrypt legacy data
  const dekFromPin = await verifyPinAndUnlock(migratedMeta, '1234');
  const dekFromPw = await verifyPasswordAndUnlock(migratedMeta, 'MySafePass123');
  assert.ok(dekFromPin && dekFromPw);
  assert.equal(await verifyPasswordAndUnlock(migratedMeta, 'WrongPass999'), null);
  assert.equal(await verifyPinAndUnlock(migratedMeta, '9999'), null);

  const dec1 = await decryptJsonRecord<{ amountMinor: number; title: string }>(encryptedExpense, dekFromPw);
  assert.deepEqual(dec1, { amountMinor: 120000, title: 'Groceries' });

  // 3. Rotate password & PIN — existing encrypted data stays readable
  const rotatedPwMeta = await rotatePassword(migratedMeta, dekFromPw, 'NewPassword456');
  assert.equal(await verifyPasswordAndUnlock(rotatedPwMeta, 'MySafePass123'), null);
  const dekAfterPwRotate = await verifyPasswordAndUnlock(rotatedPwMeta, 'NewPassword456');
  assert.ok(dekAfterPwRotate);
  assert.deepEqual(
    await decryptJsonRecord<{ amountMinor: number; title: string }>(encryptedExpense, dekAfterPwRotate),
    { amountMinor: 120000, title: 'Groceries' }
  );

  const rotatedPinMeta = await rotatePin(rotatedPwMeta, dekAfterPwRotate, '654321');
  assert.equal(rotatedPinMeta.pinLength, 6);
  assert.equal(await verifyPinAndUnlock(rotatedPinMeta, '1234'), null);
  const dekAfterPinRotate = await verifyPinAndUnlock(rotatedPinMeta, '654321');
  assert.ok(dekAfterPinRotate);
  assert.deepEqual(
    await decryptJsonRecord<{ amountMinor: number; title: string }>(encryptedExpense, dekAfterPinRotate),
    { amountMinor: 120000, title: 'Groceries' }
  );

  // 4. Fresh dual-key onboarding account creation
  const fresh = await createAccountSecurity('FreshPass987', '4321');
  assert.ok(await verifyPasswordAndUnlock(fresh.meta, 'FreshPass987'));
  assert.ok(await verifyPinAndUnlock(fresh.meta, '4321'));
});
