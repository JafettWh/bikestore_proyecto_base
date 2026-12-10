const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const {
    validateProduct,
    MIN_PRODUCT_PRICE,
    MAX_PRODUCT_PRICE,
    MIN_PRODUCT_STOCK,
    MAX_PRODUCT_STOCK
} = require('../src/utils/product-policy');

function product(price, stock) {
    return {
        name: 'Producto de prueba',
        section: 'Bicicletas',
        category: 'Montaña',
        description: 'Descripción de prueba',
        price,
        stock
    };
}

test('accepts minimum and maximum product price and stock boundaries', () => {
    assert.equal(validateProduct(product(MIN_PRODUCT_PRICE, MIN_PRODUCT_STOCK)).price, 1);
    assert.equal(validateProduct(product(MAX_PRODUCT_PRICE, MAX_PRODUCT_STOCK)).stock, 9999);
});

test('rejects product prices outside the permitted range', () => {
    for (const price of [0, MIN_PRODUCT_PRICE - 1, MAX_PRODUCT_PRICE + 1, Infinity]) {
        assert.throws(() => validateProduct(product(price, 1)), (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.statusCode, 400);
            return true;
        });
    }
});

test('rejects product stock outside the permitted integer range', () => {
    for (const stock of [0, MIN_PRODUCT_STOCK - 1, MAX_PRODUCT_STOCK + 1, 1.5]) {
        assert.throws(() => validateProduct(product(1, stock)), (error) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.statusCode, 400);
            return true;
        });
    }
});
