import React, { useState, useEffect } from "react";
import { useCart } from "../hooks/useCart";
import { useAuth } from "../hooks/useAuth";
import { formatCOP } from "../utils/formatters";
import Icon from "../components/Icon";
import Button from "../components/Button";
import Input from "../components/Input";
import { asset } from "../config/env";
import { apiRequest } from "../utils/api";
import { colombiaLocations } from "../utils/colombiaLocations";
import "../assets/styles.css";

function isValidCardNumber(value) {
    if (!/^\d{13,19}$/.test(value) || /^(\d)\1+$/.test(value)) return false;
    let sum = 0;
    let doubleDigit = false;
    for (let index = value.length - 1; index >= 0; index -= 1) {
        let digit = Number(value[index]);
        if (doubleDigit) {
            digit *= 2;
            if (digit > 9) digit -= 9;
        }
        sum += digit;
        doubleDigit = !doubleDigit;
    }
    return sum % 10 === 0;
}

function isValidExpiry(value) {
    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
    if (!match) return false;
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    const now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

const PAYMENT_METHODS = [
    { value: "card", label: "Tarjeta" },
    { value: "pse", label: "Transferencia PSE" },
    { value: "cash", label: "Efectivo" },
];

function amountToCents(value) {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
    if (!match) return null;
    return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0") || 0);
}

export const CheckoutPage = ({ onNavigate, onOrderCompleted, }) => {
    const { items, subtotal, tax, shipping, total, clearCart } = useCart();
    const { token, currentUser } = useAuth();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [address, setAddress] = useState("");
    const [neighborhood, setNeighborhood] = useState("");
    const [phone, setPhone] = useState("");
    const [department, setDepartment] = useState("");
    const [city, setCity] = useState("");
    const [paymentMode, setPaymentMode] = useState("single");
    const [paymentMethod, setPaymentMethod] = useState("card");
    const [paymentParts, setPaymentParts] = useState([
        { method: "pse", amount: "" },
        { method: "card", amount: "" },
    ]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [checkoutError, setCheckoutError] = useState("");
    // Datos simulados de tarjeta
    const [cardNumber, setCardNumber] = useState("");
    const [expiry, setExpiry] = useState("");
    const [cvv, setCvv] = useState("");
    const [bankName, setBankName] = useState("");
    // Lista de ciudades dinámicas según departamento
    const availableCities = colombiaLocations[department] || [];
    const activePaymentMethods = paymentMode === "single"
        ? [paymentMethod]
        : paymentParts.map((part) => part.method);

    useEffect(() => {
        if (!currentUser) return;
        setName(currentUser.name || "");
        setEmail(currentUser.email || "");
        setPhone((currentUser.phone || "").replace(/\D/g, "").slice(0, 10));
        setDepartment(currentUser.department || "");
        setCity(currentUser.city || "");
        setAddress(currentUser.address || "");
        setNeighborhood(currentUser.neighborhood || "");
    }, [currentUser]);

    const handleDepartmentChange = (newDept) => {
        setDepartment(newDept);
        setCity("");
    };
    // Si no hay productos en el carrito
    if (items.length === 0) {
        return (<main className="checkout-main-1">
        <Icon name="cart" size={40} className="checkout-icon-1"/>
        <h2 className="checkout-h2-1">
          No tienes productos para finalizar compra
        </h2>
        <p className="checkout-p-1">
          Tu carrito está vacío. Agrega tus bicicletas o componentes favoritos antes de continuar.
        </p>
        <Button variant="primary" size="md" onClick={() => onNavigate("home")}>
          Ir al Catálogo
        </Button>
      </main>);
    }
    const handleCheckout = async (e) => {
        e.preventDefault();
        setCheckoutError("");
        if (!/^[\p{L}\p{M}][\p{L}\p{M} .'-]{2,119}$/u.test(name.trim())) {
            setCheckoutError("Ingresa un nombre de 3 a 120 caracteres, usando letras y espacios.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) {
            setCheckoutError("Ingresa un correo electrónico válido de máximo 254 caracteres.");
            return;
        }
        if (!/^3\d{9}$/.test(phone)) {
            setCheckoutError("El teléfono móvil debe comenzar por 3 y tener 10 dígitos.");
            return;
        }
        if (!department || !availableCities.includes(city)) {
            setCheckoutError("Selecciona un departamento y una ciudad o municipio de la lista.");
            return;
        }
        if (address.trim().length < 5 || address.trim().length > 255) {
            setCheckoutError("La dirección debe tener entre 5 y 255 caracteres.");
            return;
        }
        if (neighborhood.trim().length > 120) {
            setCheckoutError("El barrio o las indicaciones no pueden superar 120 caracteres.");
            return;
        }
        if (activePaymentMethods.includes("card")) {
            if (!isValidCardNumber(cardNumber)) {
                setCheckoutError("Ingresa un número de tarjeta válido de 13 a 19 dígitos.");
                return;
            }
            if (!isValidExpiry(expiry)) {
                setCheckoutError("Ingresa una fecha de vencimiento válida en formato MM/AA y que no haya vencido.");
                return;
            }
            if (!/^\d{3}$/.test(cvv)) {
                setCheckoutError("El CVV/CVC debe contener exactamente 3 números.");
                return;
            }
        }
        if (activePaymentMethods.includes("pse") && !bankName.trim()) {
            setCheckoutError("Selecciona el banco para continuar con la transferencia.");
            return;
        }
        if (paymentMode === "split") {
            const amounts = paymentParts.map((part) => amountToCents(part.amount));
            const hasDuplicateMethods = new Set(paymentParts.map((part) => part.method)).size !== paymentParts.length;
            if (paymentParts.length < 2 || hasDuplicateMethods || amounts.some((amount) => amount === null || amount < 1)) {
                setCheckoutError("Selecciona métodos diferentes e ingresa un monto válido para cada parte.");
                return;
            }
            if (amounts.reduce((sum, amount) => sum + amount, 0) !== Math.round(total * 100)) {
                setCheckoutError("La suma de los montos debe ser igual al total del pedido.");
                return;
            }
        }
        setIsProcessing(true);
        try {
            const { data: newOrder } = await apiRequest("/orders", {
                method: "POST",
                token,
                body: {
                    name,
                    email,
                    address,
                    neighborhood,
                    phone,
                    department,
                    city,
                    ...(paymentMode === "split"
                        ? {
                            payments: paymentParts.map((part) => ({
                                method: part.method,
                                amount: part.amount,
                                bankName: part.method === "pse" ? bankName : undefined,
                            })),
                        }
                        : { paymentMethod }),
                    cardNumber,
                    expiry,
                    cvv,
                    bankName,
                    items: items.map((item) => ({
                      productId: item.id,
                      quantity: item.qty,
                      selectedSize: item.selectedSize,
                    })),
                },
            });
            clearCart();
            onOrderCompleted(newOrder);
            onNavigate("success");
        } catch (error) {
            setCheckoutError(error.message);
        } finally {
            setIsProcessing(false);
        }
    };
    return (<main className="checkout-main-2">
      <div className="checkout-div-1">
        <span className="checkout-span-1">
          Paso Final · Despacho Seguro
        </span>
        <h1 className="checkout-h1-1">
          Finaliza tu Compra
        </h1>
        <p className="checkout-p-2">
          Entrega rápida a domicilio a nivel nacional y pago protegido con cifrado bancario.
        </p>
        {checkoutError && <p className="checkout-error" role="alert">{checkoutError}</p>}
      </div>

      <div className="checkout-div-2">
        {/* Formulario de Checkout */}
        <form onSubmit={handleCheckout} className="checkout-form-1">
          {/* SECCIÓN 1: DATOS DE ENTREGA */}
          <section className="checkout-section-1">
            <span className="checkout-span-2">
              01
            </span>
            <h2 className="checkout-h2-2">
              Dirección de Despacho
            </h2>

            <div className="checkout-div-3">
              <Input label="Nombre Completo" required minLength={3} maxLength={120} pattern="[A-Za-zÁÉÍÓÚÜÑáéíóúüñ .'\-]{3,120}" title="Usa letras, espacios, apóstrofes, puntos o guiones (3 a 120 caracteres)." value={name} onChange={(e) => setName(e.target.value)}/>
              <Input label="Correo Electrónico" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)}/>

              {/* Selector de Departamento */}
              <div className="checkout-div-4">
                <label className="checkout-label-1" htmlFor="checkout-department">
                  Departamento *
                </label>
                <select id="checkout-department" required value={department} onChange={(e) => handleDepartmentChange(e.target.value)} className="checkout-select-1">
                  <option value="">Selecciona un departamento</option>
                  {Object.keys(colombiaLocations).map((dept) => (<option key={dept} value={dept}>
                      {dept}
                    </option>))}
                </select>
              </div>

              {/* Selector de ciudad para restringir el despacho a una opción válida */}
              <div className="checkout-div-4">
                <label className="checkout-label-1" htmlFor="checkout-city">
                  Ciudad o Municipio *
                </label>
                <select id="checkout-city" required value={city} onChange={(e) => setCity(e.target.value)} className="checkout-select-1">
                  <option value="">Selecciona una ciudad</option>
                  {availableCities.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
                <span className="checkout-span-3">
                  {availableCities.length ? `Opciones: ${availableCities.slice(0, 4).join(", ")}` : "Selecciona primero un departamento."}
                </span>
              </div>

              <div className="checkout-div-5">
              <Input label="Dirección de Entrega Detallada" required minLength={5} maxLength={255} pattern="[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 \#.\,\/º°'\-]{5,255}" title="Usa de 5 a 255 caracteres con letras, números y separadores comunes." placeholder="Calle, Carrera, Número, Conjunto o Apartamento" value={address} onChange={(e) => setAddress(e.target.value)}/>
              </div>

              <div className="checkout-div-5">
              <Input label="Barrio / Apartamento / Indicaciones de entrega" placeholder="Opcional" maxLength={120} pattern="[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 \#.\,\/º°'\-]{0,120}" title="Usa hasta 120 caracteres con letras, números y separadores comunes." value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}/>
              </div>

              <div className="checkout-div-5">
              <Input label="Teléfono Móvil de Contacto" required inputMode="numeric" maxLength={10} pattern="3[0-9]{9}" title="Ingresa un número colombiano de 10 dígitos que comience por 3." value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="3001234567"/>
              </div>
            </div>
          </section>

          {/* SECCIÓN 2: MÉTODO DE PAGO */}
          <section className="checkout-section-1">
            <span className="checkout-span-2">
              02
            </span>
            <h2 className="checkout-h2-2">
              Método de Pago
            </h2>

            <div className="checkout-div-6">
              <button type="button" aria-pressed={paymentMode === "single"} onClick={() => setPaymentMode("single")} className={`checkout-button-1 ${paymentMode === "single"
            ? "checkout-button-2"
            : "checkout-button-3"}`}>
                Pagar todo con un método
              </button>
              <button type="button" aria-pressed={paymentMode === "split"} onClick={() => setPaymentMode("split")} className={`checkout-button-1 ${paymentMode === "split"
            ? "checkout-button-2"
            : "checkout-button-3"}`}>
                Dividir entre varios métodos
              </button>
            </div>

            {paymentMode === "single" ? (
              <div className="checkout-payment-methods">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method.value}
                    type="button"
                    aria-pressed={paymentMethod === method.value}
                    onClick={() => setPaymentMethod(method.value)}
                    className={`checkout-button-1 ${paymentMethod === method.value ? "checkout-button-2" : "checkout-button-3"}`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="checkout-payment-parts">
                {paymentParts.map((part, index) => (
                  <div key={index} className="checkout-payment-part">
                    <div className="checkout-payment-field">
                      <label className="checkout-label-1" htmlFor={`payment-method-${index}`}>
                        Parte {index + 1} · Método
                      </label>
                      <select
                        id={`payment-method-${index}`}
                        required
                        value={part.method}
                        onChange={(event) => setPaymentParts((current) => current.map((item, itemIndex) => (
                          itemIndex === index ? { ...item, method: event.target.value } : item
                        )))}
                        className="checkout-select-2"
                      >
                        {PAYMENT_METHODS.filter((method) => method.value === part.method
                          || !paymentParts.some((other, otherIndex) => otherIndex !== index && other.method === method.value))
                          .map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                      </select>
                    </div>
                    <div className="checkout-payment-field">
                      <label className="checkout-label-1" htmlFor={`payment-amount-${index}`}>
                        Monto de esta parte (COP)
                      </label>
                      <input
                        id={`payment-amount-${index}`}
                        type="number"
                        inputMode="decimal"
                        required
                        min="0.01"
                        max={total}
                        step="0.01"
                        value={part.amount}
                        onChange={(event) => setPaymentParts((current) => current.map((item, itemIndex) => (
                          itemIndex === index ? { ...item, amount: event.target.value } : item
                        )))}
                        className="checkout-input-1"
                        aria-describedby="payment-parts-total"
                      />
                    </div>
                    {paymentParts.length > 2 && (
                      <button
                        type="button"
                        className="checkout-payment-remove"
                        onClick={() => setPaymentParts((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      >
                        Quitar parte
                      </button>
                    )}
                  </div>
                ))}
                <p id="payment-parts-total" className="checkout-p-3">
                  La suma de todas las partes debe ser exactamente {formatCOP(total)}.
                </p>
                {paymentParts.length < PAYMENT_METHODS.length && (
                  <button
                    type="button"
                    className="checkout-button-1 checkout-button-3"
                    onClick={() => setPaymentParts((current) => {
                      const nextMethod = PAYMENT_METHODS.find((method) => !current.some((part) => part.method === method.value));
                      return nextMethod ? [...current, { method: nextMethod.value, amount: "" }] : current;
                    })}
                  >
                    Agregar otra parte
                  </button>
                )}
              </div>
            )}

            {activePaymentMethods.includes("card") && (<div className="checkout-div-7">
                <div className="checkout-div-8">
                  <Input id="card-number" label="Número de Tarjeta (simulado)" required inputMode="numeric" autoComplete="off" maxLength={23} pattern="[0-9 ]{16,23}" placeholder="0000 0000 0000 0000" helper="Solo se admiten números de prueba; no uses una tarjeta real." value={cardNumber.replace(/(\d{4})(?=\d)/g, "$1 ")} onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 19))}/>
                </div>
                <Input id="card-expiry" label="Vencimiento" required inputMode="numeric" autoComplete="off" maxLength={5} pattern="(0[1-9]|1[0-2])/[0-9]{2}" placeholder="MM/AA" value={expiry} onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                }}/>
                <Input id="card-cvv" label="CVV / CVC (simulado)" required type="password" passwordHint="3 dígitos" inputMode="numeric" autoComplete="off" maxLength={3} pattern="[0-9]{3}" placeholder="Código de prueba" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 3))}/>
                <div className="checkout-div-9">
                  <span className="checkout-span-4">
                    <Icon name="check" size={13}/> Pasarela Aprobada
                  </span>
                </div>
              </div>)}

            {activePaymentMethods.includes("pse") && (<div className="checkout-div-10">
                <p className="checkout-p-3">
                  Selecciona la entidad bancaria para esta transferencia simulada.
                </p>
                <div>
                  <label className="checkout-label-2" htmlFor="checkout-bank">
                    Selecciona tu Banco:
                  </label>
                  <select id="checkout-bank" required value={bankName} onChange={(e) => setBankName(e.target.value)} className="checkout-select-2">
                    <option value="">Selecciona un banco</option>
                    <option>Bancolombia</option>
                    <option>Davivienda</option>
                    <option>Nequi / Daviplata</option>
                    <option>Banco de Bogotá</option>
                  </select>
                </div>
              </div>)}

            {activePaymentMethods.includes("cash") && (
              <p className="checkout-payment-cash">El pago en efectivo quedará registrado como pago simulado al confirmar el pedido.</p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth className="checkout-button-4" disabled={isProcessing} icon={<Icon name="arrow" size={17}/>}>
              {isProcessing
            ? "Procesando Pago Seguro..."
            : `Confirmar y Pagar ${formatCOP(total)}`}
            </Button>
          </section>
        </form>

        {/* Resumen Lateral de los Productos Reales del Carrito */}
        <aside className="checkout-aside-1">
          <h3 className="checkout-h3-1">
            Tu Pedido ({items.length} {items.length === 1 ? "ítem" : "ítems"})
          </h3>

          <div className="checkout-div-11">
            {items.map((item) => (<div key={item.cartItemId} className="checkout-div-12">
                <img src={asset(item.image)} alt={item.name} className="checkout-img-1"/>
                <div className="checkout-div-13">
                  <h4 className="checkout-h4-1">
                    {item.name}
                  </h4>
                  <div className="checkout-div-14">
                    <span>Cantidad: {item.qty}</span>
                    {item.selectedSize && <span> · Talla: {item.selectedSize}</span>}
                  </div>
                  <span className="checkout-span-5">
                    {formatCOP(item.price * item.qty)}
                  </span>
                </div>
              </div>))}
          </div>

          <div className="checkout-div-15">
            <div className="checkout-div-16">
              <span className="checkout-p-3">Subtotal:</span>
              <span className="checkout-span-6">{formatCOP(subtotal)}</span>
            </div>
            <div className="checkout-div-16">
              <span className="checkout-p-3">Envío a domicilio:</span>
              <span className={`checkout-span-7 ${shipping === 0 ? "checkout-span-8" : "checkout-span-9"}`}>
                {shipping === 0 ? "Gratis" : formatCOP(shipping)}
              </span>
            </div>
            <div className="checkout-div-16">
              <span className="checkout-p-3">Impuestos (19% IVA):</span>
              <span className="checkout-p-3">{formatCOP(tax)}</span>
            </div>
            <div className="checkout-div-17">
              <span className="checkout-span-10">Total a Pagar:</span>
              <span className="checkout-span-11">
                {formatCOP(total)}
              </span>
            </div>
          </div>

          <div className="checkout-div-18">
            <Icon name="shield" size={16} className="checkout-icon-2"/>
            <span>Compra protegida y transacción respaldada con garantía oficial BikeStore.</span>
          </div>
        </aside>
      </div>
    </main>);
};
export default CheckoutPage;
