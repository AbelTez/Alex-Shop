import { apiFetch, type ApiRequestOptions } from "./client.ts";

export const NEWSLETTER_WELCOME_CODE = "WELCOME10";

export function subscribeToNewsletter(
  email: string,
  options: ApiRequestOptions = {},
): Promise<{
  email: string;
  promoCode: string;
  alreadySubscribed: boolean;
}> {
  return apiFetch("/api/marketing/newsletter", {
    method: "POST",
    body: JSON.stringify({ email }),
    ...options,
  });
}

export function getNewsletterSubscribers(
  options: ApiRequestOptions = {},
): Promise<Array<{ email: string; subscribedAt: string }>> {
  return apiFetch("/api/marketing/newsletter", options);
}

export function submitContactMessage(
  payload: {
    name?: string;
    email?: string;
    subject?: string;
    message?: string;
  } = {},
  options: ApiRequestOptions = {},
): Promise<{
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}> {
  return apiFetch("/api/marketing/contact", {
    method: "POST",
    body: JSON.stringify(payload),
    ...options,
  });
}
