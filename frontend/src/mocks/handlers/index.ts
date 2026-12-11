import { authHandlers } from "./authHandlers.ts";
import { couponsHandlers } from "./couponsHandlers.ts";
import { interactionsHandlers } from "./interactionsHandlers.ts";
import { listingsHandlers } from "./listingsHandlers.ts";
import { marketingHandlers } from "./marketingHandlers.ts";
import { ordersHandlers } from "./ordersHandlers.ts";
import { reviewsHandlers } from "./reviewsHandlers.ts";

export const handlers = [
  ...listingsHandlers,
  ...interactionsHandlers,
  ...ordersHandlers,
  ...authHandlers,
  ...couponsHandlers,
  ...reviewsHandlers,
  ...marketingHandlers,
];
