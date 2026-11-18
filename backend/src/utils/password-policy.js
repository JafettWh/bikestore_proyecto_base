const AppError = require('./AppError');

const MAX_PASSWORD_BYTES = 72;

function validatePassword(password, label = 'La contraseña') {
    if (typeof password !== 'string' || password.length < 8) {
        throw new AppError(`${label} debe tener mínimo 8 caracteres`, 400);
    }
    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
        throw new AppError(`${label} no puede superar 72 bytes UTF-8`, 400);
    }
    return password;
}

module.exports = { validatePassword, MAX_PASSWORD_BYTES };
