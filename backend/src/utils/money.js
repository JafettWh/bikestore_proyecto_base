const AppError = require('./AppError');

function calculateCheckoutTotal(subtotalInCents) {
    if (!Number.isSafeInteger(subtotalInCents) || subtotalInCents < 0) {
        throw new AppError('El total del pedido está fuera del rango permitido', 400);
    }
    const totalInCents = subtotalInCents + Math.round(subtotalInCents * 0.19);
    if (!Number.isSafeInteger(totalInCents)) {
        throw new AppError('El total del pedido está fuera del rango permitido', 400);
    }
    return totalInCents;
}

module.exports = { calculateCheckoutTotal };
