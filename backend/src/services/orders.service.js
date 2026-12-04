const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { validateFullName, validatePhone, validateDeliveryAddress } = require('../utils/customer-data');
const { validatePayments, validatePaymentTotal } = require('../utils/payment-method');
const { calculateCheckoutTotal } = require('../utils/money');

function validateCheckout(data) {
    const name = validateFullName(data.name);
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AppError('El correo de envío no es válido', 400);
    }
    const phone = validatePhone(data.phone, true);
    const deliveryAddress = validateDeliveryAddress(data, { required: true, strictCity: true });
    const payments = validatePayments(data);
    if (payments.some((payment) => payment.method === 'card')) {
        const digits = String(data.cardNumber || '');
        if (!/^\d{13,19}$/.test(digits) || /^(\d)\1+$/.test(digits)) {
            throw new AppError('El número de la tarjeta simulada no es válido', 400);
        }
        let sum = 0;
        let doubleDigit = false;
        for (let index = digits.length - 1; index >= 0; index -= 1) {
            let digit = Number(digits[index]);
            if (doubleDigit) {
                digit *= 2;
                if (digit > 9) digit -= 9;
            }
            sum += digit;
            doubleDigit = !doubleDigit;
        }
        if (sum % 10 !== 0) throw new AppError('El número de la tarjeta simulada no es válido', 400);
        const expiry = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(data.expiry || ''));
        if (!expiry) throw new AppError('La fecha de vencimiento debe tener el formato MM/AA', 400);
        const month = Number(expiry[1]);
        const year = 2000 + Number(expiry[2]);
        const now = new Date();
        if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
            throw new AppError('La tarjeta simulada está vencida', 400);
        }
        if (!/^\d{3}$/.test(String(data.cvv || ''))) {
            throw new AppError('El CVV/CVC debe contener exactamente 3 números', 400);
        }
    }
    return { name, email, phone, ...deliveryAddress, payments };
}

async function createOrder(userId, data) {
    const checkout = validateCheckout(data);
    if (!Array.isArray(data.items) || !data.items.length || data.items.length > 100) {
        throw new AppError('El carrito está vacío o contiene demasiados productos', 400);
    }
    const requestedItems = new Map();
    for (const item of data.items) {
        const productId = Number(item?.productId);
        const quantity = Number(item?.quantity);
        if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1) {
            throw new AppError('El carrito contiene un producto o cantidad inválidos', 400);
        }
        const existing = requestedItems.get(productId);
        requestedItems.set(productId, { productId, quantity: quantity + (existing?.quantity || 0) });
    }
    const lines = [...requestedItems.values()];
    const productIds = [...new Set(lines.map((item) => item.productId))].sort((left, right) => left - right);
    const connection = await pool.getConnection();
    let orderId;
    try {
        await connection.beginTransaction();
        const placeholders = productIds.map(() => '?').join(',');
        const [products] = await connection.execute(
            `SELECT id_producto AS id, nombre_producto AS name, precio_producto AS price,
                    stock, estado_producto AS status
             FROM producto WHERE id_producto IN (${placeholders}) ORDER BY id_producto FOR UPDATE`,
            productIds
        );
        const productById = new Map(products.map((product) => [Number(product.id), product]));
        const quantitiesByProduct = new Map();
        const items = lines.map((line) => {
            const product = productById.get(line.productId);
            if (!product || product.status !== 'active') {
                throw new AppError('Uno de los productos ya no está disponible', 409);
            }
            quantitiesByProduct.set(line.productId, (quantitiesByProduct.get(line.productId) || 0) + line.quantity);
            return {
                product_id: line.productId,
                quantity: line.quantity,
                name: product.name,
                price: product.price,
                stock: product.stock,
                status: product.status,
            };
        });
        for (const item of items) {
            const requestedQuantity = quantitiesByProduct.get(item.product_id);
            if (requestedQuantity > Number(item.stock)) {
                throw new AppError(`Existencias insuficientes para ${item.name}. Disponibles: ${item.stock}`, 409);
            }
        }

        const subtotalInCents = items.reduce(
            (sum, item) => sum + Math.round(Number(item.price) * 100) * Number(item.quantity),
            0
        );
        const totalInCents = calculateCheckoutTotal(subtotalInCents);
        const total = totalInCents / 100;
        const payments = validatePaymentTotal(checkout.payments, total);
        const [users] = await connection.execute(
            `SELECT id_usuario FROM usuario
             WHERE id_usuario = ? AND estado_usuario = 'active' FOR UPDATE`,
            [userId]
        );
        if (!users.length) throw new AppError('Usuario activo no encontrado', 404);
        await connection.execute(
            `UPDATE usuario
             SET nombre_usuario = ?, correo_usuario = ?, telefono_usuario = ?, direccion_detallada = ?,
                 barrio = ?, ciudad = ?, departamento = ?
             WHERE id_usuario = ?`,
            [
                checkout.name,
                checkout.email,
                checkout.phone,
                checkout.address,
                checkout.neighborhood || null,
                checkout.city,
                checkout.department,
                userId
            ]
        );
        const [result] = await connection.execute(
            `INSERT INTO pedido (id_usuario, estado_pedido) VALUES (?, 'paid')`,
            [userId]
        );
        orderId = result.insertId;
        for (const item of items) {
            await connection.execute(
                `INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_unitario)
                 VALUES (?, ?, ?, ?)`,
                [orderId, item.product_id, item.quantity, item.price]
            );
        }
        for (const [productId, quantity] of quantitiesByProduct) {
            const [result] = await connection.execute(
                `UPDATE producto SET stock = stock - ?
                 WHERE id_producto = ? AND estado_producto = 'active' AND stock >= ?`,
                [quantity, productId, quantity]
            );
            if (!result.affectedRows) throw new AppError('El stock cambió durante la compra; revisa tu carrito', 409);
        }
        for (const payment of payments) {
            await connection.execute(
                `INSERT INTO pago (id_pedido, valor_pago, metodo_pago, banco_origen)
                 VALUES (?, ?, ?, ?)`,
                [orderId, payment.amount, payment.method, payment.bankName]
            );
        }
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            throw new AppError('El correo ya está asociado a otra cuenta', 409);
        }
        throw error;
    } finally {
        connection.release();
    }
    return getOrder(orderId, userId);
}

async function getOrder(id, userId) {
    const [orders] = await pool.execute(
        `SELECT o.id_pedido AS id, o.id_usuario AS user_id, o.estado_pedido AS status,
            o.estado_logistico AS logistics_status,
            u.nombre_usuario AS customer_name, u.correo_usuario AS customer_email,
            u.telefono_usuario AS customer_phone, u.direccion_detallada AS address,
            u.barrio AS neighborhood, u.ciudad AS city, u.departamento AS department,
            DATE_FORMAT(o.fecha_pedido, '%Y-%m-%dT%H:%i:%sZ') AS created_at
         FROM pedido o
         JOIN usuario u ON u.id_usuario = o.id_usuario
         WHERE o.id_pedido = ? AND (? IS NULL OR o.id_usuario = ?)`,
        [id, userId ?? null, userId ?? null]
    );
    if (!orders.length) throw new AppError('Pedido no encontrado', 404);
    const order = orders[0];
    const [items] = await pool.execute(
        `SELECT oi.id_producto AS id, p.nombre_producto AS name, oi.precio_unitario AS price,
            oi.cantidad AS qty,
            (SELECT i.imagen_producto FROM imagen_producto i
             WHERE i.id_producto = p.id_producto ORDER BY i.id_imagen LIMIT 1) AS image
         FROM detalle_pedido oi JOIN producto p ON p.id_producto = oi.id_producto
         WHERE oi.id_pedido = ? ORDER BY oi.id_detalle_pedido`,
        [id]
    );
    const [payments] = await pool.execute(
        `SELECT metodo_pago AS method, valor_pago AS amount, banco_origen AS bankName
         FROM pago WHERE id_pedido = ? ORDER BY id_pago`,
        [id]
    );
    const paymentTotalInCents = payments.reduce(
        (sum, payment) => sum + Math.round(Number(payment.amount) * 100),
        0
    );
    const paymentTotal = paymentTotalInCents / 100;
    if (order.status === 'paid' && !payments.length) {
        throw new AppError('El pedido pagado no tiene pagos registrados', 500);
    }
    const [orderTotals] = await pool.execute(
        `SELECT SUM(oi.cantidad * oi.precio_unitario) AS subtotal,
                SUM(oi.cantidad * oi.precio_unitario)
                  + ROUND(SUM(oi.cantidad * oi.precio_unitario) * 0.19, 0) AS total
         FROM detalle_pedido oi
         INNER JOIN producto p ON p.id_producto = oi.id_producto
         WHERE oi.id_pedido = ?`,
        [id]
    );
    const calculatedTotal = Number(orderTotals[0]?.total || 0);
    const orderNumber = `BS-${order.id}`;
    const paymentMethod = payments.length > 1 ? 'mixed' : payments[0]?.method || null;
    return {
        internalId: Number(order.id),
        id: Number(order.id),
        orderNumber,
        customerName: order.customer_name,
        email: order.customer_email,
        phone: order.customer_phone,
        address: order.address,
        neighborhood: order.neighborhood,
        city: [order.city, order.department].filter(Boolean).join(', '),
        department: order.department,
        paymentMethod,
        payments: payments.map((payment) => ({
            method: payment.method,
            amount: Number(payment.amount),
            bankName: payment.bankName
        })),
        items: items.map((item) => ({
            ...item,
            id: Number(item.id),
            price: Number(item.price),
            qty: Number(item.qty)
        })),
        subtotal: Number(orderTotals[0]?.subtotal || 0),
        total: paymentTotal === calculatedTotal ? calculatedTotal : paymentTotal,
        status: order.status === 'paid' ? 'Pagado' : 'Cancelado',
        logisticsStatus: order.logistics_status,
        createdAt: order.created_at,
        date: new Date(order.created_at).toLocaleString('es-CO')
    };
}

async function listMyOrders(userId) {
    const [rows] = await pool.execute('SELECT id_pedido AS id FROM pedido WHERE id_usuario = ? ORDER BY fecha_pedido DESC', [userId]);
    const orders = [];
    for (const row of rows) orders.push(await getOrder(row.id, userId));
    return orders;
}

async function listAllOrders() {
    const [rows] = await pool.execute(
        'SELECT id_pedido AS id FROM pedido ORDER BY fecha_pedido DESC'
    );
    const orders = [];
    for (const row of rows) orders.push(await getOrder(row.id, null));
    return orders;
}

const LOGISTICS_STATUSES = ['empaquetado', 'en camino', 'entregado', 'retornado'];

async function updateLogisticsStatus(id, status) {
    const orderId = Number(id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) {
        throw new AppError('El identificador del pedido no es válido', 400);
    }
    if (!LOGISTICS_STATUSES.includes(status)) {
        throw new AppError('El estado logístico no es válido', 400);
    }
    const [result] = await pool.execute(
        `UPDATE pedido SET estado_logistico = ?
         WHERE id_pedido = ? AND estado_pedido = 'paid'`,
        [status, orderId]
    );
    if (!result.affectedRows) {
        const [rows] = await pool.execute(
            'SELECT estado_pedido, estado_logistico FROM pedido WHERE id_pedido = ?',
            [orderId]
        );
        if (!rows.length) throw new AppError('Pedido no encontrado', 404);
        if (rows[0].estado_pedido === 'paid' && rows[0].estado_logistico === status) {
            return getOrder(orderId, null);
        }
        throw new AppError('Solo se puede actualizar el envío de pedidos pagados', 409);
    }
    return getOrder(orderId, null);
}

module.exports = {
    createOrder,
    getOrder,
    listMyOrders,
    listAllOrders,
    updateLogisticsStatus,
    LOGISTICS_STATUSES
};
