const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { validatePassword } = require('../src/utils/password-policy');

test('accepts a password meeting the documented minimum', () => {
    assert.equal(validatePassword('BikePass1'), 'BikePass1');
});

test('rejects passwords shorter than eight characters', () => {
    assert.throws(() => validatePassword('short7'), (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 400);
        return true;
    });
});

test('rejects passwords longer than bcrypt UTF-8 byte limit', () => {
    assert.throws(() => validatePassword('á'.repeat(37)), (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 400);
        assert.match(error.message, /72 bytes UTF-8/);
        return true;
    });
});

test('accepts a password at the bcrypt UTF-8 byte limit', () => {
    const password = 'á'.repeat(36);
    assert.equal(Buffer.byteLength(password, 'utf8'), 72);
    assert.equal(validatePassword(password), password);
});

test('rejects missing and non-string passwords', () => {
    assert.throws(() => validatePassword(undefined), AppError);
    assert.throws(() => validatePassword(12345678), AppError);
});
