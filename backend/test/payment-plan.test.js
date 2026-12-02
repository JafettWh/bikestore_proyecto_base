const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const {
    amountToCents,
    validatePaymentPlan,
    validatePaymentTotal
} = require('../src/utils/payment-plan');

test('parses positive currency amounts with up to two decimals', () => {
    assert.equal(amountToCents('1250'), 125000);
    assert.equal(amountToCents('1250.5'), 125050);
    assert.equal(amountToCents('1250.50'), 125050);
    assert.equal(amountToCents('1.234'), null);
    assert.equal(amountToCents('1e3'), null);
});

test('keeps the existing single-payment request shape', () => {
    const plan = validatePaymentPlan({ paymentMethod: 'pse', bankName: 'Bancolombia' });
    assert.equal(plan.orderMethod, 'pse');
    assert.equal(plan.hasSplitPayments, false);
    assert.deepEqual(plan.payments, [{ method: 'pse', bankName: 'Bancolombia', amountCents: null }]);
});

test('requires distinct methods and positive amounts for split payments', () => {
    assert.throws(() => validatePaymentPlan({
        payments: [{ method: 'card', amount: '100' }]
    }), AppError);
    assert.throws(() => validatePaymentPlan({
        payments: [
            { method: 'card', amount: '100' },
            { method: 'card', amount: '50' }
        ]
    }), AppError);
    assert.throws(() => validatePaymentPlan({
        payments: [
            { method: 'cash', amount: '0' },
            { method: 'pse', amount: '100', bankName: 'Bancolombia' }
        ]
    }), AppError);
});

test('accepts split payments only when they equal the server-calculated total', () => {
    const plan = validatePaymentPlan({
        payments: [
            { method: 'pse', amount: '125.25', bankName: 'Davivienda' },
            { method: 'cash', amount: '74.75' }
        ]
    });
    assert.equal(plan.orderMethod, 'mixed');
    assert.doesNotThrow(() => validatePaymentTotal(plan.payments, 200));
    assert.throws(() => validatePaymentTotal(plan.payments, 201), AppError);
});
