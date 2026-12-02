const AppError = require('./AppError');

const PAYMENT_METHODS = ['card', 'pse', 'cash'];

function validatePaymentMethod(data) {
    const method = data.paymentMethod;
    if (!PAYMENT_METHODS.includes(method)) {
        throw new AppError('Selecciona un método de pago válido', 400);
    }

    const bankName = method === 'pse' && typeof data.bankName === 'string'
        ? data.bankName.trim()
        : null;
    if (method === 'pse' && (!bankName || bankName.length > 100)) {
        throw new AppError('Selecciona un banco válido para la transferencia', 400);
    }

    return { method, bankName };
}

module.exports = { validatePaymentMethod };
