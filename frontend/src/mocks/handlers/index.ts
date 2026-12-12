import { authHandlers } from "./authHandlers.ts";
import { chatHandlers } from "./chatHandlers.ts";
import { couponsHandlers } from "./couponsHandlers.ts";
import { interactionsHandlers } from "./interactionsHandlers.ts";
import { listingsHandlers } from "./listingsHandlers.ts";
import { marketingHandlers } from "./marketingHandlers.ts";
import { moderationHandlers } from "./moderationHandlers.ts";
import { monetizationHandlers } from "./monetizationHandlers.ts";
import { ordersHandlers } from "./ordersHandlers.ts";
import { requestsHandlers } from "./requestsHandlers.ts";
import { reviewsHandlers } from "./reviewsHandlers.ts";
import { sellersHandlers } from "./sellersHandlers.ts";

export const handlers = [
  ...listingsHandlers,
  ...sellersHandlers,
  ...monetizationHandlers,
  ...moderationHandlers,
  ...chatHandlers,
  ...interactionsHandlers,
  ...ordersHandlers,
  ...authHandlers,
  ...couponsHandlers,
  ...reviewsHandlers,
  ...marketingHandlers,
  ...requestsHandlers,
];
