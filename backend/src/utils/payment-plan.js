const AppError = require('./AppError');

const PAYMENT_METHODS = ['card', 'pse', 'cash'];
const MAX_PAYMENT_PARTS = PAYMENT_METHODS.length;

function amountToCents(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
    if (!match) return null;
    return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0') || 0);
}

function validatePaymentPlan(data) {
    const hasSplitPayments = Object.prototype.hasOwnProperty.call(data, 'payments');
    const payments = hasSplitPayments ? data.payments : [{
        method: data.paymentMethod,
        bankName: data.bankName,
        amount: null
    }];

    if (!Array.isArray(payments)
        || payments.length < (hasSplitPayments ? 2 : 1)
        || payments.length > MAX_PAYMENT_PARTS) {
        throw new AppError('Registra entre 2 y 3 partes para dividir el pago', 400);
    }

    const methods = new Set();
    const normalized = payments.map((payment) => {
        if (!payment || !PAYMENT_METHODS.includes(payment.method) || methods.has(payment.method)) {
            throw new AppError('Cada parte debe usar un método de pago válido y diferente', 400);
        }
        methods.add(payment.method);

        const bankName = payment.method === 'pse' && typeof payment.bankName === 'string'
            ? payment.bankName.trim()
            : null;
        if (payment.method === 'pse' && (!bankName || bankName.length > 100)) {
            throw new AppError('Selecciona un banco válido para la transferencia', 400);
        }

        const amountCents = hasSplitPayments ? amountToCents(payment.amount) : null;
        if (hasSplitPayments && (!amountCents || amountCents < 1)) {
            throw new AppError('Cada monto de pago debe ser mayor que cero y tener máximo 2 decimales', 400);
        }

        return { method: payment.method, bankName, amountCents };
    });

    return {
        payments: normalized,
        orderMethod: normalized.length > 1 ? 'mixed' : normalized[0].method,
        hasSplitPayments
    };
}

function validatePaymentTotal(payments, total) {
    const totalCents = Math.round(Number(total) * 100);
    const paidCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
    if (paidCents !== totalCents) {
        throw new AppError('La suma de los montos debe ser igual al total del pedido', 400);
    }
}

module.exports = { amountToCents, validatePaymentPlan, validatePaymentTotal };
