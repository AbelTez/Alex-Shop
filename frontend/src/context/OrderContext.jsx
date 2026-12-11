import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../api/mockClient";
import * as ordersApi from "../api/ordersApi";
import { OrderContext } from "./orderContext";

/**
 * Provides order listing and order placement/status actions backed by ordersApi,
 * keeping cross-tab and in-tab order updates synchronized.
 */
export function OrderProvider({ children }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  const applySuccess = useCallback((items) => {
    if (!isMountedRef.current) return;
    setOrders(items);
    setError(null);
    setIsLoading(false);
  }, []);

  const applyError = useCallback((err) => {
    if (err?.name === "AbortError" || !isMountedRef.current) return;
    setError(err?.message || "Failed to load orders");
    setIsLoading(false);
  }, []);

  const refreshOrders = useCallback(
    async (filters = {}) => {
      setIsLoading(true);
      setError(null);
      try {
        const items = await ordersApi.getOrders(filters, { delayMs: 200 });
        applySuccess(items);
        return items;
      } catch (err) {
        applyError(err);
        return [];
      }
    },
    [applySuccess, applyError],
  );

  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();

    ordersApi
      .getOrders({}, { delayMs: 150, signal: controller.signal })
      .then(applySuccess)
      .catch(applyError);

    const handleSync = () => {
      ordersApi
        .getOrders({}, { delayMs: 0 })
        .then(applySuccess)
        .catch(applyError);
    };

    const handleStorage = (event) => {
      if (event.key === API_STORAGE_KEYS.ORDERS) handleSync();
    };
    const handleInTab = (event) => {
      if (event.detail?.key === API_STORAGE_KEYS.ORDERS) handleSync();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      isMountedRef.current = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, [applySuccess, applyError]);

  const placeOrder = useCallback(async (payload) => {
    return ordersApi.createOrder(payload);
  }, []);

  const updateOrderStatus = useCallback(async (orderId, status) => {
    return ordersApi.updateOrderStatus(orderId, status);
  }, []);

  const cancelOrder = useCallback(async (orderId, reason) => {
    return ordersApi.cancelOrder(orderId, reason);
  }, []);

  const requestOrderReturn = useCallback(async (orderId, reason) => {
    return ordersApi.requestOrderReturn(orderId, reason);
  }, []);

  const issueOrderRefund = useCallback(async (orderId, amount) => {
    return ordersApi.issueOrderRefund(orderId, amount);
  }, []);

  const value = useMemo(
    () => ({
      orders,
      isLoading,
      error,
      refreshOrders,
      getOrderById: ordersApi.getOrderById,
      placeOrder,
      updateOrderStatus,
      cancelOrder,
      requestOrderReturn,
      issueOrderRefund,
    }),
    [
      orders,
      isLoading,
      error,
      refreshOrders,
      placeOrder,
      updateOrderStatus,
      cancelOrder,
      requestOrderReturn,
      issueOrderRefund,
    ],
  );

  return (
    <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
  );
}
