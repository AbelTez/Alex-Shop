import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { applyMockDelay, readMockStore, writeMockStore } from "../storage.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const NEWSLETTER_WELCOME_CODE = "WELCOME10";

interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

interface ContactMessageRecord {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export const marketingHandlers = [
  http.get("/api/marketing/newsletter", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(
      readMockStore<NewsletterSubscriber[]>(API_STORAGE_KEYS.NEWSLETTER, []),
    );
  }),

  http.post("/api/marketing/newsletter", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { email?: string };
    const normalized = String(body?.email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address.", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const subscribers = readMockStore<NewsletterSubscriber[]>(
      API_STORAGE_KEYS.NEWSLETTER,
      [],
    );
    const existing = subscribers.find((item) => item.email === normalized);

    if (existing) {
      return HttpResponse.json({
        email: normalized,
        promoCode: NEWSLETTER_WELCOME_CODE,
        alreadySubscribed: true,
      });
    }

    writeMockStore(API_STORAGE_KEYS.NEWSLETTER, [
      ...subscribers,
      { email: normalized, subscribedAt: new Date().toISOString() },
    ]);

    return HttpResponse.json(
      {
        email: normalized,
        promoCode: NEWSLETTER_WELCOME_CODE,
        alreadySubscribed: false,
      },
      { status: 201 },
    );
  }),

  http.post("/api/marketing/contact", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      subject?: string;
      message?: string;
    };

    const errors: Record<string, string> = {};
    if (!String(body?.name || "").trim()) errors.name = "Name is required.";
    if (!EMAIL_PATTERN.test(String(body?.email || "").trim())) {
      errors.email = "Valid email address is required.";
    }
    if (!String(body?.message || "").trim()) errors.message = "Message is required.";

    if (Object.keys(errors).length > 0) {
      return HttpResponse.json(
        {
          message: "Please correct the highlighted fields.",
          code: "VALIDATION_ERROR",
          fieldErrors: errors,
        },
        { status: 400 },
      );
    }

    const messages = readMockStore<ContactMessageRecord[]>(
      API_STORAGE_KEYS.CONTACT_MESSAGES,
      [],
    );
    const record: ContactMessageRecord = {
      _id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(body.name).trim(),
      email: String(body.email).trim().toLowerCase(),
      subject: String(body.subject || "General enquiry").trim(),
      message: String(body.message).trim(),
      createdAt: new Date().toISOString(),
    };

    writeMockStore(API_STORAGE_KEYS.CONTACT_MESSAGES, [...messages, record]);
    return HttpResponse.json(record, { status: 201 });
  }),
];
