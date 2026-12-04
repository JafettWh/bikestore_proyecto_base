const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { calculateCheckoutTotal } = require('../src/utils/money');

test('adds 19 percent to the base price and rounds to cents', () => {
    assert.equal(calculateCheckoutTotal(10000), 11900);
    assert.equal(calculateCheckoutTotal(489900000), 582981000);
    assert.equal(calculateCheckoutTotal(1), 1);
});

test('rejects invalid or unsafe base totals', () => {
    assert.throws(() => calculateCheckoutTotal(-1), AppError);
    assert.throws(() => calculateCheckoutTotal(Number.MAX_SAFE_INTEGER), AppError);
});
