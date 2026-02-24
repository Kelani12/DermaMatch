import { getCurrentUser } from './auth.js';

/**
 * Cart Manager - Handles user-specific carts
 * Uses a single consistent key: 'dermamatch_cart'
 * so all pages (cart.html, checkout.html, product-detail.html, etc.)
 * read and write the same data.
 */

const CART_KEY = 'dermamatch_cart';

// Get cart
export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

// Save cart
export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
  window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { cart } }));
}

// Clear cart
export function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadge();
  window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { cart: [] } }));
}

// Add item to cart
// BUG FIX: previously saveCart(cart) was after a return statement when
// updating an existing item, so the quantity update was never persisted.
export function addToCart(product) {
  const cart = getCart();
  const existingItem = cart.find(item => String(item.id) === String(product.id));

  if (existingItem) {
    existingItem.quantity += 1;
    saveCart(cart); // was missing — quantity update was never saved
    return { success: true, action: 'updated', item: existingItem };
  } else {
    const newItem = {
      id: String(product.id),
      name: product.name,
      brand: product.brand || '',
      price: parseFloat(product.price) || 0,
      imageUrl: product.imageUrl || '',
      quantity: 1
    };
    cart.push(newItem);
    saveCart(cart);
    return { success: true, action: 'added', item: newItem };
  }
}

// Remove item from cart
export function removeFromCart(productId) {
  const cart = getCart().filter(item => String(item.id) !== String(productId));
  saveCart(cart);
  return { success: true };
}

// Update item quantity
export function updateQuantity(productId, newQuantity) {
  if (newQuantity <= 0) return removeFromCart(productId);

  const cart = getCart();
  const item = cart.find(i => String(i.id) === String(productId));

  if (item) {
    item.quantity = newQuantity;
    saveCart(cart);
    return { success: true, item };
  }

  return { success: false, error: 'Item not found' };
}

// Get cart subtotal
export function getCartTotal() {
  return getCart().reduce((sum, item) => sum + (parseFloat(item.price) * (item.quantity || 1)), 0);
}

// Get total item count
export function getCartItemCount() {
  return getCart().reduce((sum, item) => sum + (parseInt(item.quantity) || 1), 0);
}

// Update the cart badge in the navbar
export function updateCartBadge() {
  const totalItems = getCartItemCount();
  const badge = document.getElementById('cart-badge');
  if (badge) {
    badge.textContent = totalItems;
    badge.style.display = totalItems > 0 ? 'flex' : 'none';
  }
}

// Merge guest cart into user cart on sign-in
export function mergeGuestCartIntoUserCart() {
  // With a single shared key there's nothing to merge —
  // the cart already persists across sign-in.
  // This function is kept so existing import statements don't break.
}

// Initialize cart badge on page load
export function initializeCartBadge() {
  updateCartBadge();
  window.addEventListener('cartUpdated', updateCartBadge);
}