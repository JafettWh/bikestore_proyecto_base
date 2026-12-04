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

function validatePayments(data) {
    if (!Object.prototype.hasOwnProperty.call(data, 'payments')) {
        return [{ ...validatePaymentMethod(data), amount: null }];
    }

    if (!Array.isArray(data.payments) || data.payments.length < 1 || data.payments.length > PAYMENT_METHODS.length) {
        throw new AppError('Selecciona entre uno y tres métodos de pago', 400);
    }

    const methods = new Set();
    return data.payments.map((payment) => {
        if (!payment || typeof payment !== 'object' || methods.has(payment.method)) {
            throw new AppError('Cada método de pago debe ser válido y único', 400);
        }
        methods.add(payment.method);
        const { method, bankName } = validatePaymentMethod({
            paymentMethod: payment.method,
            bankName: payment.bankName
        });
        const amount = Number(payment.amount);
        const amountInCents = Math.round(amount * 100);
        if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amountInCents)
            || Math.abs(amount * 100 - amountInCents) > 1e-6) {
            throw new AppError('El valor de cada pago debe ser mayor a cero y tener máximo dos decimales', 400);
        }
        return { method, bankName, amount: amountInCents / 100 };
    });
}

function validatePaymentTotal(payments, total) {
    const totalInCents = Math.round(Number(total) * 100);
    const normalizedPayments = payments.map((payment) => ({
        ...payment,
        amount: payment.amount === null ? totalInCents / 100 : payment.amount
    }));
    const paidInCents = normalizedPayments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
    if (paidInCents !== totalInCents) {
        throw new AppError('La suma de los métodos de pago debe ser igual al total del pedido', 400);
    }
    return normalizedPayments;
}

module.exports = { validatePaymentMethod, validatePayments, validatePaymentTotal };
