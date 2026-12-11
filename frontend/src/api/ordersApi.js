import { SEED_PRODUCTS } from "../data/products.js";
import { getVariants } from "../utils/productHelpers.js";
import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

const SEED_ORDERS = [
  {
    _id: "ORD-100241",
    userId: "usr-customer-1",
    customerEmail: "guest@example.com",
    createdAt: "2026-11-26T14:20:00.000Z",
    status: "Delivered",
    isPaid: true,
    paidAt: "2026-11-26T14:21:00.000Z",
    isDelivered: true,
    deliveredAt: "2026-12-01T11:05:00.000Z",
    paymentMethod: "PayPal",
    shippingMethod: "Standard Shipping",
    trackingNumber: "TRK-99482019",
    shippingAddress: {
      firstName: "Guest",
      lastName: "Shopper",
      address: "123 Main St",
      city: "New York",
      postalCode: "10001",
      country: "United States",
      phone: "+1-555-0101",
    },
    orderItems: [
      {
        productId: "prod-001",
        sku: "UT-BMB-BLK-M",
        name: "Urban Tailored Bomber Jacket",
        size: "M",
        color: "Black",
        quantity: 1,
        price: 120,
        image:
          "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
      },
    ],
    subtotal: 120,
    discount: 0,
    shippingCost: 0,
    tax: 9.6,
    totalPrice: 129.6,
    refundedAmount: 0,
    returnRequest: null,
  },
  {
    _id: "ORD-100242",
    userId: "usr-customer-1",
    customerEmail: "guest@example.com",
    createdAt: "2026-12-06T09:15:00.000Z",
    status: "Shipped",
    isPaid: true,
    paidAt: "2026-12-06T09:16:00.000Z",
    isDelivered: false,
    paymentMethod: "Card",
    shippingMethod: "Express Shipping",
    trackingNumber: "TRK-77310482",
    shippingAddress: {
      firstName: "Guest",
      lastName: "Shopper",
      address: "456 Bole Road",
      city: "Addis Ababa",
      postalCode: "1000",
      country: "Ethiopia",
      phone: "+251-911-000000",
    },
    orderItems: [
      {
        productId: "prod-005",
        sku: "DC-JNS-BLU-M",
        name: "Selvedge Straight Denim Jeans",
        size: "M",
        color: "Blue",
        quantity: 1,
        price: 95,
        image:
          "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
      },
    ],
    subtotal: 95,
    discount: 0,
    shippingCost: 15,
    tax: 7.6,
    totalPrice: 117.6,
    refundedAmount: 0,
    returnRequest: null,
  },
];

function loadOrders() {
  return readApiStorage(API_STORAGE_KEYS.ORDERS, SEED_ORDERS);
}

function saveOrders(orders) {
  return writeApiStorage(API_STORAGE_KEYS.ORDERS, orders);
}

/**
 * Builds an order ID that is verified unique against existing orders.
 * The timestamp slice alone repeats roughly every 16 minutes, so the candidate
 * is checked and widened until it does not collide.
 * @param {Array<object>} existingOrders
 * @returns {string}
 */
function generateUniqueOrderId(existingOrders = []) {
  const taken = new Set(existingOrders.map((order) => order._id));

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const stamp = Date.now().toString().slice(-6);
    const suffix = Math.floor(10 + Math.random() * 90);
    const candidate = `ORD-${stamp}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }

  // Exhausted the short format: fall back to a form that cannot collide.
  let fallback = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  while (taken.has(fallback)) {
    fallback = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return fallback;
}

/**
 * Lists orders with optional customer email, status, or search filter.
 */
export function getOrders({ email = "", status = "", search = "" } = {}, options = {}) {
  return simulateNetwork(() => {
    const query = search.trim().toLowerCase();
    return loadOrders().filter((order) => {
      if (email && order.customerEmail.toLowerCase() !== email.toLowerCase()) {
        return false;
      }
      if (status && order.status.toLowerCase() !== status.toLowerCase()) {
        return false;
      }
      if (query) {
        const hay = `${order._id} ${order.customerEmail} ${order.shippingAddress?.firstName || ""} ${order.shippingAddress?.lastName || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, options);
}

/**
 * Fetches a single order by ID.
 */
export function getOrderById(orderId, options = {}) {
  return simulateNetwork(() => {
    const order = loadOrders().find((item) => item._id === orderId);
    if (!order) {
      throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    }
    return order;
  }, options);
}

/**
 * Atomically validates stock, decrements inventory per variant SKU, and saves the new order.
 */
export function createOrder(payload, options = {}) {
  return simulateNetwork(() => {
    if (!Array.isArray(payload?.orderItems) || payload.orderItems.length === 0) {
      throw new ApiError(400, "Order must contain at least one item", "EMPTY_ORDER");
    }

    const products = readApiStorage(API_STORAGE_KEYS.PRODUCTS, SEED_PRODUCTS);
    const updatedProducts = [...products];
    const logs = readApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, []);
    const newLogs = [];

    for (const item of payload.orderItems) {
      const pIdx = updatedProducts.findIndex((p) => p._id === item.productId);
      if (pIdx === -1 || updatedProducts[pIdx].status !== "published") {
        throw new ApiError(
          404,
          `Product ${item.name} is no longer available`,
          "PRODUCT_NOT_FOUND",
        );
      }

      const product = updatedProducts[pIdx];
      const variants = [...getVariants(product)];
      const vIdx = variants.findIndex((v) => v.sku === item.sku);
      if (vIdx === -1) {
        throw new ApiError(404, `Variant ${item.sku} not found`, "VARIANT_NOT_FOUND");
      }

      if (variants[vIdx].stock < item.quantity) {
        throw new ApiError(
          409,
          `Only ${variants[vIdx].stock} left for ${item.name} (${item.size}/${item.color})`,
          "INSUFFICIENT_STOCK",
        );
      }

      const prevStock = variants[vIdx].stock;
      const nextStock = prevStock - item.quantity;
      variants[vIdx] = { ...variants[vIdx], stock: nextStock };
      updatedProducts[pIdx] = { ...product, variants };

      newLogs.push({
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        productId: product._id,
        productName: product.name,
        sku: item.sku,
        delta: -item.quantity,
        previousStock: prevStock,
        newStock: nextStock,
        reason: "order_placed",
      });
    }

    if (!payload?.customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.customerEmail)) {
      throw new ApiError(400, "Valid customer email is required", "VALIDATION_ERROR");
    }

    const orders = loadOrders();
    const newOrder = {
      ...payload,
      _id: generateUniqueOrderId(orders),
      createdAt: new Date().toISOString(),
      status: payload.status || "Processing",
      isDelivered: false,
      refundedAmount: 0,
      returnRequest: null,
      trackingNumber: `TRK-${Math.floor(10000000 + Math.random() * 90000000)}`,
    };

    writeApiStorage(API_STORAGE_KEYS.PRODUCTS, updatedProducts);
    writeApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, [...newLogs, ...logs].slice(0, 200));
    saveOrders([newOrder, ...orders]);

    return newOrder;
  }, options);
}

/**
 * Updates order fulfillment status.
 */
export function updateOrderStatus(orderId, status, options = {}) {
  return simulateNetwork(() => {
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === orderId);
    if (idx === -1) {
      throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    }

    const updated = {
      ...orders[idx],
      status,
      isDelivered: status === "Delivered",
      deliveredAt:
        status === "Delivered"
          ? orders[idx].deliveredAt || new Date().toISOString()
          : orders[idx].deliveredAt,
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return updated;
  }, options);
}

/**
 * Cancels a Processing order and restores variant inventory atomically.
 */
export function cancelOrder(orderId, reason = "Customer requested cancellation", options = {}) {
  return simulateNetwork(() => {
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === orderId);
    if (idx === -1) {
      throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    }

    const order = orders[idx];
    if (order.status !== "Processing") {
      throw new ApiError(
        409,
        `Orders in "${order.status}" status cannot be cancelled`,
        "CANNOT_CANCEL_ORDER",
      );
    }

    const products = readApiStorage(API_STORAGE_KEYS.PRODUCTS, SEED_PRODUCTS);
    const updatedProducts = [...products];
    const logs = readApiStorage(API_STORAGE_KEYS.INVENTORY_LOGS, []);
    const restoreLogs = [];

    for (const item of order.orderItems || []) {
      const pIdx = updatedProducts.findIndex((p) => p._id === item.productId);
      if (pIdx === -1) continue;
      const product = updatedProducts[pIdx];
      const variants = [...getVariants(product)];
      const vIdx = variants.findIndex((v) => v.sku === item.sku);
      if (vIdx === -1) continue;

      const prevStock = variants[vIdx].stock;
      const nextStock = prevStock + Number(item.quantity || 0);
      variants[vIdx] = { ...variants[vIdx], stock: nextStock };
      updatedProducts[pIdx] = { ...product, variants };

      restoreLogs.push({
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        productId: product._id,
        productName: product.name,
        sku: item.sku,
        delta: Number(item.quantity || 0),
        previousStock: prevStock,
        newStock: nextStock,
        reason: "order_cancelled",
      });
    }

    const updatedOrder = {
      ...order,
      status: "Cancelled",
      cancellationReason: reason,
      cancelledAt: new Date().toISOString(),
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updatedOrder;

    writeApiStorage(API_STORAGE_KEYS.PRODUCTS, updatedProducts);
    if (restoreLogs.length > 0) {
      writeApiStorage(
        API_STORAGE_KEYS.INVENTORY_LOGS,
        [...restoreLogs, ...logs].slice(0, 200),
      );
    }
    saveOrders(nextOrders);

    return updatedOrder;
  }, options);
}

/**
 * Checks whether an email address has a non-cancelled order containing `productId`.
 */
export function hasPurchasedProduct(email, productId, options = {}) {
  return simulateNetwork(() => {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !productId) return false;
    return loadOrders().some(
      (order) =>
        order.customerEmail?.toLowerCase() === normalizedEmail &&
        order.status !== "Cancelled" &&
        (order.orderItems || []).some((item) => item.productId === productId),
    );
  }, { delayMs: 50, ...options });
}

/**
 * Submits a customer return request (RMA) on a delivered order.
 */
export function requestOrderReturn(orderId, reason, options = {}) {
  return simulateNetwork(() => {
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === orderId);
    if (idx === -1) {
      throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    }

    const order = orders[idx];
    if (order.status !== "Delivered") {
      throw new ApiError(
        409,
        "Returns can only be requested for delivered orders",
        "RETURN_NOT_ELIGIBLE",
      );
    }
    if (order.returnRequest) {
      throw new ApiError(
        409,
        "A return request already exists for this order",
        "RETURN_ALREADY_REQUESTED",
      );
    }

    const updated = {
      ...order,
      returnRequest: {
        status: "Approved — Label Ready",
        reason: String(reason || "").trim() || "Size / fit issue",
        requestedAt: new Date().toISOString(),
        rmaCode: `RMA-${orderId.replace("ORD-", "")}`,
        carrier: "Rabbit Express Returns",
      },
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return updated;
  }, options);
}

/**
 * Records a partial or full refund on an order.
 */
export function issueOrderRefund(orderId, amount, options = {}) {
  return simulateNetwork(() => {
    const orders = loadOrders();
    const idx = orders.findIndex((item) => item._id === orderId);
    if (idx === -1) {
      throw new ApiError(404, "Order not found", "ORDER_NOT_FOUND");
    }

    const order = orders[idx];
    const nextRefund = Math.min(
      order.totalPrice,
      (Number(order.refundedAmount) || 0) + Number(amount),
    );

    const updated = {
      ...order,
      refundedAmount: Number(nextRefund.toFixed(2)),
      status: nextRefund >= order.totalPrice ? "Refunded" : order.status,
    };

    const nextOrders = [...orders];
    nextOrders[idx] = updated;
    saveOrders(nextOrders);
    return updated;
  }, options);
}
