import { createContext, useContext } from "react";

export const CartContext = createContext(null);

/**
 * Accesses client-owned shopping cart state, drawer controls, promo codes, and a11y announcements.
 */
export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
