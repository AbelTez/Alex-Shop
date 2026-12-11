import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

/**
 * Accesses current authenticated session, role helpers, profile mutations, and saved addresses.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
