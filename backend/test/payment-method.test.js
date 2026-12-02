const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { validatePaymentMethod } = require('../src/utils/payment-method');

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

test('rejects split or unknown payment methods', () => {
    assert.throws(() => validatePaymentMethod({ paymentMethod: 'mixed' }), AppError);
    assert.throws(() => validatePaymentMethod({ payments: [{ method: 'cash' }] }), AppError);
});
