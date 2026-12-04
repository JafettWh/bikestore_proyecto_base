const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { validatePaymentMethod, validatePayments, validatePaymentTotal } = require('../src/utils/payment-method');

test('accepts each modeled payment method', () => {
    for (const method of ['card', 'pse', 'cash']) {
        const bankName = method === 'pse' ? 'Bancolombia' : null;
        assert.deepEqual(validatePaymentMethod({ paymentMethod: method, bankName }), {
            method,
            bankName
        });
    }
});

test('requires a valid bank only for PSE', () => {
    assert.deepEqual(validatePaymentMethod({
        paymentMethod: 'pse',
        bankName: ' Bancolombia '
    }), {
        method: 'pse',
        bankName: 'Bancolombia'
    });
    assert.throws(() => validatePaymentMethod({ paymentMethod: 'pse' }), AppError);
    assert.throws(() => validatePaymentMethod({
        paymentMethod: 'pse',
        bankName: 'x'.repeat(101)
    }), AppError);
});

test('accepts split payments and requires distinct valid methods', () => {
    assert.deepEqual(validatePayments({
        payments: [
            { method: 'card', amount: 40 },
            { method: 'cash', amount: 60 }
        ]
    }), [
        { method: 'card', bankName: null, amount: 40 },
        { method: 'cash', bankName: null, amount: 60 }
    ]);
    assert.deepEqual(validatePaymentTotal([
        { method: 'card', amount: 40 },
        { method: 'cash', amount: 60 }
    ], 100).map((payment) => payment.amount), [40, 60]);
    assert.throws(() => validatePaymentTotal([
        { method: 'card', amount: 40 },
        { method: 'cash', amount: 59.99 }
    ], 100), AppError);
    assert.throws(() => validatePayments({
        payments: [
            { method: 'cash', amount: 40 },
            { method: 'cash', amount: 60 }
        ]
    }), AppError);
    assert.throws(() => validatePayments({
        payments: [
            { method: 'cash', amount: 10 },
            { method: 'card', amount: 10 },
            { method: 'pse', amount: 10 },
            { method: 'cash', amount: 10 }
        ]
    }), AppError);
});

test('preserves the single-method API payload', () => {
    const payments = validatePayments({ paymentMethod: 'cash' });
    assert.deepEqual(validatePaymentTotal(payments, 100), [
        { method: 'cash', bankName: null, amount: 100 }
    ]);
    assert.throws(() => validatePaymentMethod({ paymentMethod: 'mixed' }), AppError);
});
