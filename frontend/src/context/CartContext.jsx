import { createContext, useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";

export const CartContext = createContext(undefined);

function readCart(key) {
  const saved = localStorage.getItem(key);
  if (!saved) return [];
  try {
    const items = JSON.parse(saved);
    if (!Array.isArray(items)) return [];
    const products = new Map();
    for (const item of items) {
      if (!item || item.id === undefined) continue;
      const selectedSize = item.selectedSize == null ? undefined : String(item.selectedSize);
      const cartItemId = selectedSize ? `${item.id}::${selectedSize}` : String(item.id);
      const existing = products.get(cartItemId);
      const quantity = Number(item.qty) + Number(existing?.qty || 0);
      products.set(cartItemId, {
        ...item,
        cartItemId,
        qty: Math.min(quantity, Number(item.stock)),
        selectedSize,
      });
    }
    return [...products.values()];
  } catch {
    localStorage.removeItem(key);
    return [];
  }
}

function writeCart(key, items) {
  if (!key) return;
  if (items.length) localStorage.setItem(key, JSON.stringify(items));
  else localStorage.removeItem(key);
}

function cartKeyFor(user) {
  return user?.role === "cliente" ? `bikestore_cart_user_${user.id}` : "bikestore_cart";
}

function mergeCartItems(savedItems, guestItems) {
  const merged = new Map(savedItems.map((item) => [item.cartItemId, item]));
  for (const guestItem of guestItems) {
    const saved = merged.get(guestItem.cartItemId);
    if (!saved) {
      merged.set(guestItem.cartItemId, guestItem);
      continue;
    }
    const requestedQty = Number(saved.qty) + Number(guestItem.qty);
    merged.set(guestItem.cartItemId, {
      ...saved,
      qty: Math.min(requestedQty, Number(saved.stock)),
    });
  }
  const quantitiesByProduct = new Map();
  return [...merged.values()].reduce((items, item) => {
    const productId = String(item.id);
    const available = Math.max(0, Number(item.stock) - (quantitiesByProduct.get(productId) || 0));
    const quantity = Math.min(Number(item.qty), available);
    if (quantity > 0) {
      quantitiesByProduct.set(productId, (quantitiesByProduct.get(productId) || 0) + quantity);
      items.push({ ...item, qty: quantity });
    }
    return items;
  }, []);
}

export const CartProvider = ({ children }) => {
  const { currentUser, isReady: authReady } = useAuth();
  const [items, setItems] = useState(() => readCart("bikestore_cart"));
  const [cartError, setCartError] = useState("");
  const [storageKey, setStorageKey] = useState("bikestore_cart");

  useEffect(() => {
    const handleCartClear = () => {
      setItems([]);
      setCartError("");
      setStorageKey("");
    };
    window.addEventListener("bikestore:cart-clear", handleCartClear);
    return () => window.removeEventListener("bikestore:cart-clear", handleCartClear);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (currentUser?.role === "admin") {
      setItems([]);
      setCartError("");
      setStorageKey("");
      return;
    }
    const userCartKey = cartKeyFor(currentUser);
    const savedItems = readCart(userCartKey);
    if (currentUser?.role === "cliente") {
      const guestItems = readCart("bikestore_cart");
      const mergedItems = mergeCartItems(savedItems, guestItems);
      localStorage.removeItem("bikestore_cart");
      writeCart(userCartKey, mergedItems);
      setItems(mergedItems);
      setCartError("");
    } else {
      setItems(savedItems);
    }
    setStorageKey(userCartKey);
  }, [authReady, currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (authReady) writeCart(storageKey, items);
  }, [items, storageKey, authReady]);

  const syncCart = async (user = currentUser) => {
    if (user?.role === "admin") {
      setItems([]);
      setStorageKey("");
      return;
    }
    const key = cartKeyFor(user);
    if (user?.role === "cliente") {
      const mergedItems = mergeCartItems(readCart(key), readCart("bikestore_cart"));
      localStorage.removeItem("bikestore_cart");
      writeCart(key, mergedItems);
      setItems(mergedItems);
    } else {
      setItems(readCart(key));
    }
    setStorageKey(key);
  };

  const addItem = async (product, quantity = 1, selectedSize) => {
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
      return { success: false, message: "La cantidad debe ser un entero mayor a cero." };
    }
    if (product.stock < 1) {
      return { success: false, message: "El producto no tiene existencias." };
    }

    const normalizedSize = selectedSize == null ? undefined : String(selectedSize);
    const cartItemId = normalizedSize ? `${product.id}::${normalizedSize}` : String(product.id);
    const existing = items.find((item) => item.cartItemId === cartItemId);
    const otherQuantity = items.reduce((sum, item) => (
      String(item.id) === String(product.id) && item.cartItemId !== cartItemId
        ? sum + Number(item.qty)
        : sum
    ), 0);
    const requestedQuantity = Number(existing?.qty || 0) + Number(quantity);
    const updatedQuantity = Math.min(requestedQuantity, Number(product.stock) - otherQuantity);
    if (updatedQuantity < 1) {
      return { success: false, message: `Máximo disponible: ${Math.max(0, Number(product.stock) - otherQuantity)} unidades.` };
    }
    const cartItem = {
      ...product,
      cartItemId,
      qty: updatedQuantity,
      selectedSize: normalizedSize,
    };
    setItems((current) => existing
      ? current.map((item) => item.cartItemId === cartItemId ? cartItem : item)
      : [...current, cartItem]);
    return {
      success: true,
      message: updatedQuantity < requestedQuantity
        ? `La cantidad se ajustó al stock disponible (${product.stock}).`
        : `${product.name} agregado al carrito.`,
    };
  };

  const updateQty = async (id, delta) => {
    const target = items.find((item) => item.cartItemId === id);
    if (!target) return { success: false, message: "Producto no encontrado en el carrito." };
    const quantity = target.qty + delta;
    if (quantity < 1) return { success: false, message: "La cantidad mínima es una unidad." };
    const otherQuantity = items.reduce((sum, item) => (
      String(item.id) === String(target.id) && item.cartItemId !== id
        ? sum + Number(item.qty)
        : sum
    ), 0);
    const availableQuantity = Number(target.stock) - otherQuantity;
    if (quantity > availableQuantity) {
      return { success: false, message: `Máximo disponible: ${Math.max(0, availableQuantity)} unidades.` };
    }
    setItems((current) => current.map((item) => item.cartItemId === id ? { ...item, qty: quantity } : item));
    return { success: true };
  };

  const removeItem = async (id) => {
    setItems((current) => current.filter((item) => item.cartItemId !== id));
    return { success: true };
  };

  const clearCart = () => {
    if (storageKey) localStorage.removeItem(storageKey);
    localStorage.removeItem("bikestore_cart");
    setItems([]);
  };
  const subtotalInCents = items.reduce(
    (sum, item) => sum + Math.round(Number(item.price) * 100) * item.qty,
    0
  );
  const taxInCents = Math.round(subtotalInCents * 0.19);
  const subtotal = subtotalInCents / 100;
  const tax = taxInCents / 100;
  const total = (subtotalInCents + taxInCents) / 100;
  const cartCount = items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        updateQty,
        removeItem,
        clearCart,
        subtotal,
        tax,
        total,
        cartCount,
        cartError,
        refreshCart: syncCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
