const AppError = require('./AppError');

const MIN_PRODUCT_PRICE = 1;
const MAX_PRODUCT_PRICE = 99999999;
const MIN_PRODUCT_STOCK = 1;
const MAX_PRODUCT_STOCK = 9999;

function validateProduct(data) {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const description = typeof data.description === 'string' ? data.description.trim() : '';
    const price = Number(data.price);
    const stock = Number(data.stock);
    if (!name || !data.section || !data.category || !description) {
        throw new AppError('Nombre, sección, categoría y descripción son obligatorios', 400);
    }
    if (!Number.isFinite(price) || price < MIN_PRODUCT_PRICE || price > MAX_PRODUCT_PRICE) {
        throw new AppError('El precio debe estar entre 1 y 99.999.999 COP', 400);
    }
    if (!Number.isInteger(stock) || stock < MIN_PRODUCT_STOCK || stock > MAX_PRODUCT_STOCK) {
        throw new AppError('Las existencias deben ser un entero entre 1 y 9.999', 400);
    }
    return { name, description, price, stock };
}

module.exports = {
    validateProduct,
    MIN_PRODUCT_PRICE,
    MAX_PRODUCT_PRICE,
    MIN_PRODUCT_STOCK,
    MAX_PRODUCT_STOCK
};
