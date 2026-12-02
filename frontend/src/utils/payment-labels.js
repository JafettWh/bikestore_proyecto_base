const PAYMENT_METHOD_LABELS = {
    card: "Tarjeta",
    pse: "Transferencia PSE",
    cash: "Efectivo",
    mixed: "Varios métodos",
};

export function getPaymentMethodLabel(method) {
    return PAYMENT_METHOD_LABELS[method] || "Método de pago";
}
