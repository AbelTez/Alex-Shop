import { createContext, useContext } from "react";

export const WishlistContext = createContext(null);

/**
 * Accesses client-owned wishlist items and toggle/remove actions.
 */
export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}
