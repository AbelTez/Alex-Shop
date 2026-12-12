import { http, HttpResponse } from "msw";
import { API_STORAGE_KEYS } from "../../api/client.ts";
import { applyMockDelay, readMockStore, writeMockStore } from "../storage.ts";

export interface UserAddress {
  _id: string;
  label?: string;
  firstName?: string;
  lastName?: string;
  address: string;
  city: string;
  postalCode?: string;
  country: string;
  phone?: string;
  isDefault: boolean;
}

export interface StoredUserRecord {
  _id: string;
  name: string;
  email: string;
  password?: string;
  role: "customer" | "admin";
  createdAt: string;
  addresses: UserAddress[];
}

export type PublicUser = Omit<StoredUserRecord, "password">;

export const SEED_USERS: StoredUserRecord[] = [
  {
    _id: "usr-customer-1",
    name: "Guest Shopper",
    email: "guest@example.com",
    password: "password123",
    role: "customer",
    createdAt: "2026-10-01T10:00:00.000Z",
    addresses: [
      {
        _id: "addr-1",
        label: "Home",
        firstName: "Guest",
        lastName: "Shopper",
        address: "123 Main St",
        city: "New York",
        postalCode: "10001",
        country: "United States",
        phone: "+1-555-0101",
        isDefault: true,
      },
    ],
  },
  {
    // Owner of "Bole Tech Hub" (seller-techpulse). Without this account the
    // seller dashboard has no signed-in owner and falls back to an arbitrary
    // store, so the merchant flows cannot be demonstrated.
    _id: "usr-seller-tech",
    name: "Dawit Mekonnen",
    email: "seller@rabbitstore.com",
    password: "seller123",
    role: "customer",
    createdAt: "2026-10-01T10:00:00.000Z",
    addresses: [
      {
        _id: "addr-seller-1",
        label: "Showroom",
        firstName: "Dawit",
        lastName: "Mekonnen",
        address: "Bole Medhanialem, Shop 14",
        city: "Addis Ababa",
        postalCode: "1000",
        country: "Ethiopia",
        phone: "+251-911-204466",
        isDefault: true,
      },
    ],
  },
  {
    _id: "usr-admin-1",
    name: "Store Admin",
    email: "admin@rabbitstore.com",
    password: "admin123",
    role: "admin",
    createdAt: "2026-10-01T10:00:00.000Z",
    addresses: [],
  },
  {
    _id: "usr-seller-tech",
    name: "Dawit Mekonnen",
    email: "seller@techhub.et",
    password: "seller123",
    role: "customer",
    createdAt: "2026-02-14T10:00:00.000Z",
    addresses: [],
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(user: StoredUserRecord | null | undefined): PublicUser | null {
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

function loadUsers(): StoredUserRecord[] {
  return readMockStore<StoredUserRecord[]>(API_STORAGE_KEYS.USERS, SEED_USERS);
}

function saveUsers(users: StoredUserRecord[]): StoredUserRecord[] {
  return writeMockStore(API_STORAGE_KEYS.USERS, users);
}

function syncSessionIfMatching(userId: string, safeUser: PublicUser | null): void {
  const session = readMockStore<PublicUser | null>(API_STORAGE_KEYS.AUTH_SESSION, null);
  if (session?._id === userId) {
    writeMockStore(API_STORAGE_KEYS.AUTH_SESSION, safeUser);
  }
}

export const authHandlers = [
  http.post("/api/auth/login", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { email?: string; password?: string };
    const normalizedEmail = String(body?.email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail) || !body?.password) {
      return HttpResponse.json(
        {
          message: "Valid email and password are required",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const user = loadUsers().find(
      (item) => item.email.toLowerCase() === normalizedEmail,
    );

    if (!user || user.password !== body.password) {
      return HttpResponse.json(
        { message: "Invalid email or password", code: "INVALID_CREDENTIALS" },
        { status: 401 },
      );
    }

    const safe = sanitizeUser(user);
    writeMockStore(API_STORAGE_KEYS.AUTH_SESSION, safe);
    return HttpResponse.json(safe);
  }),

  http.post("/api/auth/register", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
    };
    const users = loadUsers();
    const trimmedName = String(body?.name || "").trim();
    const normalizedEmail = String(body?.email || "").trim().toLowerCase();

    if (!trimmedName) {
      return HttpResponse.json(
        { message: "Full name is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (!body?.password || body.password.length < 6) {
      return HttpResponse.json(
        {
          message: "Password must be at least 6 characters",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }
    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      return HttpResponse.json(
        {
          message: "An account with this email already exists",
          code: "EMAIL_EXISTS",
        },
        { status: 409 },
      );
    }

    const newUser: StoredUserRecord = {
      _id: `usr-${Date.now()}`,
      name: trimmedName,
      email: normalizedEmail,
      password: body.password,
      role: "customer",
      createdAt: new Date().toISOString(),
      addresses: [],
    };

    saveUsers([...users, newUser]);
    const safe = sanitizeUser(newUser);
    writeMockStore(API_STORAGE_KEYS.AUTH_SESSION, safe);
    return HttpResponse.json(safe, { status: 201 });
  }),

  http.post("/api/auth/logout", async ({ request }) => {
    await applyMockDelay(request);
    writeMockStore(API_STORAGE_KEYS.AUTH_SESSION, null);
    return HttpResponse.json({ ok: true });
  }),

  http.get("/api/auth/me", async ({ request }) => {
    await applyMockDelay(request);
    const session = readMockStore<PublicUser | null>(
      API_STORAGE_KEYS.AUTH_SESSION,
      null,
    );
    return HttpResponse.json(session);
  }),

  http.post("/api/auth/forgot-password", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { email?: string };
    const normalizedEmail = String(body?.email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      ok: true,
      message: `If an account exists for ${normalizedEmail}, password reset instructions have been sent.`,
    });
  }),

  http.get("/api/users", async ({ request }) => {
    await applyMockDelay(request);
    return HttpResponse.json(loadUsers().map(sanitizeUser));
  }),

  http.post("/api/users", async ({ request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
    };
    const users = loadUsers();
    const trimmedName = String(body?.name || "").trim();
    const normalizedEmail = String(body?.email || "").trim().toLowerCase();

    if (!trimmedName) {
      return HttpResponse.json(
        { message: "Full name is required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    if (!body?.password || body.password.length < 6) {
      return HttpResponse.json(
        {
          message: "Password must be at least 6 characters",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }
    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      return HttpResponse.json(
        {
          message: "An account with this email already exists",
          code: "EMAIL_EXISTS",
        },
        { status: 409 },
      );
    }

    const newUser: StoredUserRecord = {
      _id: `usr-${Date.now()}-${Math.floor(10 + Math.random() * 90)}`,
      name: trimmedName,
      email: normalizedEmail,
      password: body.password,
      role: body.role === "admin" ? "admin" : "customer",
      createdAt: new Date().toISOString(),
      addresses: [],
    };

    saveUsers([...users, newUser]);
    return HttpResponse.json(sanitizeUser(newUser), { status: 201 });
  }),

  http.patch("/api/users/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const updates = (await request.json()) as { name?: string; email?: string };
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "User not found", code: "USER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const nextName =
      updates.name !== undefined ? String(updates.name).trim() : users[idx].name;
    if (!nextName) {
      return HttpResponse.json(
        { message: "Name cannot be empty", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    const nextEmail =
      updates.email !== undefined
        ? String(updates.email).trim().toLowerCase()
        : users[idx].email;
    if (!EMAIL_PATTERN.test(nextEmail)) {
      return HttpResponse.json(
        { message: "Please enter a valid email address", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }

    if (
      users.some(
        (item) => item._id !== params.id && item.email.toLowerCase() === nextEmail,
      )
    ) {
      return HttpResponse.json(
        { message: "That email address is already in use", code: "EMAIL_EXISTS" },
        { status: 409 },
      );
    }

    const updated = { ...users[idx], name: nextName, email: nextEmail };
    const nextUsers = [...users];
    nextUsers[idx] = updated;
    saveUsers(nextUsers);

    const safe = sanitizeUser(updated);
    syncSessionIfMatching(String(params.id), safe);
    return HttpResponse.json(safe);
  }),

  http.post("/api/users/:id/change-password", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "User not found", code: "USER_NOT_FOUND" },
        { status: 404 },
      );
    }
    if (users[idx].password !== body.currentPassword) {
      return HttpResponse.json(
        { message: "Current password is incorrect", code: "INVALID_PASSWORD" },
        { status: 400 },
      );
    }
    if (!body.newPassword || body.newPassword.length < 6) {
      return HttpResponse.json(
        {
          message: "New password must be at least 6 characters",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const nextUsers = [...users];
    nextUsers[idx] = { ...users[idx], password: body.newPassword };
    saveUsers(nextUsers);
    return HttpResponse.json({ ok: true });
  }),

  http.post("/api/users/:id/addresses", async ({ params, request }) => {
    await applyMockDelay(request);
    const addressPayload = (await request.json()) as Partial<UserAddress>;
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "User not found", code: "USER_NOT_FOUND" },
        { status: 404 },
      );
    }
    if (
      !addressPayload?.address?.trim() ||
      !addressPayload?.city?.trim() ||
      !addressPayload?.country?.trim()
    ) {
      return HttpResponse.json(
        {
          message: "Street address, city, and country are required",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const existing = users[idx].addresses || [];
    const addressId = addressPayload._id || `addr-${Date.now()}`;
    const shouldBeDefault =
      Boolean(addressPayload.isDefault) || existing.length === 0;

    const nextAddress: UserAddress = {
      ...(addressPayload as UserAddress),
      _id: addressId,
      isDefault: shouldBeDefault,
    };

    let nextAddresses = existing.some((item) => item._id === addressId)
      ? existing.map((item) => (item._id === addressId ? nextAddress : item))
      : [...existing, nextAddress];

    if (shouldBeDefault) {
      nextAddresses = nextAddresses.map((item) => ({
        ...item,
        isDefault: item._id === addressId,
      }));
    }

    const updated = { ...users[idx], addresses: nextAddresses };
    const nextUsers = [...users];
    nextUsers[idx] = updated;
    saveUsers(nextUsers);

    const safe = sanitizeUser(updated);
    syncSessionIfMatching(String(params.id), safe);
    return HttpResponse.json(safe);
  }),

  http.delete(
    "/api/users/:id/addresses/:addressId",
    async ({ params, request }) => {
      await applyMockDelay(request);
      const users = loadUsers();
      const idx = users.findIndex((item) => item._id === params.id);
      if (idx === -1) {
        return HttpResponse.json(
          { message: "User not found", code: "USER_NOT_FOUND" },
          { status: 404 },
        );
      }

      let nextAddresses = (users[idx].addresses || []).filter(
        (item) => item._id !== params.addressId,
      );

      if (
        nextAddresses.length > 0 &&
        !nextAddresses.some((item) => item.isDefault)
      ) {
        nextAddresses = nextAddresses.map((item, i) => ({
          ...item,
          isDefault: i === 0,
        }));
      }

      const updated = { ...users[idx], addresses: nextAddresses };
      const nextUsers = [...users];
      nextUsers[idx] = updated;
      saveUsers(nextUsers);

      const safe = sanitizeUser(updated);
      syncSessionIfMatching(String(params.id), safe);
      return HttpResponse.json(safe);
    },
  ),

  http.patch("/api/users/:id/role", async ({ params, request }) => {
    await applyMockDelay(request);
    const body = (await request.json()) as { role: "customer" | "admin" };
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === params.id);
    if (idx === -1) {
      return HttpResponse.json(
        { message: "User not found", code: "USER_NOT_FOUND" },
        { status: 404 },
      );
    }

    const nextUsers = [...users];
    nextUsers[idx] = { ...users[idx], role: body.role };
    saveUsers(nextUsers);

    const safe = sanitizeUser(nextUsers[idx]);
    syncSessionIfMatching(String(params.id), safe);
    return HttpResponse.json(safe);
  }),

  http.delete("/api/users/:id", async ({ params, request }) => {
    await applyMockDelay(request);
    const session = readMockStore<PublicUser | null>(
      API_STORAGE_KEYS.AUTH_SESSION,
      null,
    );
    if (session?._id === params.id) {
      return HttpResponse.json(
        {
          message: "You cannot delete the currently signed-in admin account",
          code: "CANNOT_DELETE_SELF",
        },
        { status: 409 },
      );
    }
    const users = loadUsers();
    saveUsers(users.filter((item) => item._id !== params.id));
    return HttpResponse.json({ deletedId: params.id });
  }),
];
