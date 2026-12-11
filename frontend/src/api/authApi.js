import {
  API_STORAGE_KEYS,
  ApiError,
  readApiStorage,
  simulateNetwork,
  writeApiStorage,
} from "./mockClient.js";

// Frontend-only seeded demo accounts; real auth/RBAC moves to backend/ later.
const SEED_USERS = [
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
    _id: "usr-admin-1",
    name: "Store Admin",
    email: "admin@rabbitstore.com",
    password: "admin123",
    role: "admin",
    createdAt: "2026-10-01T10:00:00.000Z",
    addresses: [],
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(user) {
  if (!user) return null;
  const safeUser = { ...user };
  delete safeUser.password;
  return safeUser;
}

function loadUsers() {
  return readApiStorage(API_STORAGE_KEYS.USERS, SEED_USERS);
}

function saveUsers(users) {
  return writeApiStorage(API_STORAGE_KEYS.USERS, users);
}

function syncSessionIfMatching(userId, safeUser) {
  const session = readApiStorage(API_STORAGE_KEYS.AUTH_SESSION, null);
  if (session?._id === userId) {
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safeUser);
  }
}

export function login({ email, password }, options = {}) {
  return simulateNetwork(() => {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail) || !password) {
      throw new ApiError(400, "Valid email and password are required", "VALIDATION_ERROR");
    }

    const users = loadUsers();
    const user = users.find(
      (item) => item.email.toLowerCase() === normalizedEmail,
    );

    if (!user || user.password !== password) {
      throw new ApiError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    const safe = sanitizeUser(user);
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safe);
    return safe;
  }, options);
}

export function register({ name, email, password }, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const trimmedName = String(name || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!trimmedName) {
      throw new ApiError(400, "Full name is required", "VALIDATION_ERROR");
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new ApiError(400, "Please enter a valid email address", "VALIDATION_ERROR");
    }
    if (!password || password.length < 6) {
      throw new ApiError(
        400,
        "Password must be at least 6 characters",
        "VALIDATION_ERROR",
      );
    }

    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      throw new ApiError(409, "An account with this email already exists", "EMAIL_EXISTS");
    }

    const newUser = {
      _id: `usr-${Date.now()}`,
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: "customer",
      createdAt: new Date().toISOString(),
      addresses: [],
    };

    saveUsers([...users, newUser]);
    const safe = sanitizeUser(newUser);
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safe);
    return safe;
  }, options);
}

export function logout(options = {}) {
  return simulateNetwork(() => {
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, null);
    return { ok: true };
  }, { delayMs: 50, ...options });
}

export function getCurrentUser(options = {}) {
  return simulateNetwork(
    () => readApiStorage(API_STORAGE_KEYS.AUTH_SESSION, null),
    { delayMs: 50, ...options },
  );
}

export function requestPasswordReset(email, options = {}) {
  return simulateNetwork(() => {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new ApiError(400, "Please enter a valid email address", "VALIDATION_ERROR");
    }
    return {
      ok: true,
      message: `If an account exists for ${normalizedEmail}, password reset instructions have been sent.`,
    };
  }, options);
}

export function updateProfile(userId, updates, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }

    const nextName =
      updates.name !== undefined ? String(updates.name).trim() : users[idx].name;
    if (!nextName) {
      throw new ApiError(400, "Name cannot be empty", "VALIDATION_ERROR");
    }

    const nextEmail =
      updates.email !== undefined
        ? String(updates.email).trim().toLowerCase()
        : users[idx].email;
    if (!EMAIL_PATTERN.test(nextEmail)) {
      throw new ApiError(400, "Please enter a valid email address", "VALIDATION_ERROR");
    }

    if (
      users.some(
        (item) =>
          item._id !== userId && item.email.toLowerCase() === nextEmail,
      )
    ) {
      throw new ApiError(
        409,
        "That email address is already in use",
        "EMAIL_EXISTS",
      );
    }

    const updated = {
      ...users[idx],
      name: nextName,
      email: nextEmail,
    };

    const nextUsers = [...users];
    nextUsers[idx] = updated;
    saveUsers(nextUsers);

    const safe = sanitizeUser(updated);
    syncSessionIfMatching(userId, safe);
    return safe;
  }, options);
}

export function changePassword(
  userId,
  currentPassword,
  newPassword,
  options = {},
) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }
    if (users[idx].password !== currentPassword) {
      throw new ApiError(400, "Current password is incorrect", "INVALID_PASSWORD");
    }
    if (!newPassword || newPassword.length < 6) {
      throw new ApiError(
        400,
        "New password must be at least 6 characters",
        "VALIDATION_ERROR",
      );
    }

    const nextUsers = [...users];
    nextUsers[idx] = { ...users[idx], password: newPassword };
    saveUsers(nextUsers);
    return { ok: true };
  }, options);
}

export function saveAddress(userId, addressPayload, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }

    if (
      !addressPayload?.address?.trim() ||
      !addressPayload?.city?.trim() ||
      !addressPayload?.country?.trim()
    ) {
      throw new ApiError(
        400,
        "Street address, city, and country are required",
        "VALIDATION_ERROR",
      );
    }

    const existing = users[idx].addresses || [];
    const addressId = addressPayload._id || `addr-${Date.now()}`;
    const shouldBeDefault =
      Boolean(addressPayload.isDefault) || existing.length === 0;

    const nextAddress = {
      ...addressPayload,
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
    syncSessionIfMatching(userId, safe);
    return safe;
  }, options);
}

export function deleteAddress(userId, addressId, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }

    let nextAddresses = (users[idx].addresses || []).filter(
      (item) => item._id !== addressId,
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
    syncSessionIfMatching(userId, safe);
    return safe;
  }, options);
}

export function getUsers(options = {}) {
  return simulateNetwork(() => loadUsers().map(sanitizeUser), options);
}

export function updateUserRole(userId, role, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }
    const nextUsers = [...users];
    nextUsers[idx] = { ...users[idx], role };
    saveUsers(nextUsers);

    const safe = sanitizeUser(nextUsers[idx]);
    syncSessionIfMatching(userId, safe);
    return safe;
  }, options);
}

export function deleteUser(userId, options = {}) {
  return simulateNetwork(() => {
    const session = readApiStorage(API_STORAGE_KEYS.AUTH_SESSION, null);
    if (session?._id === userId) {
      throw new ApiError(
        409,
        "You cannot delete the currently signed-in admin account",
        "CANNOT_DELETE_SELF",
      );
    }
    const users = loadUsers();
    saveUsers(users.filter((item) => item._id !== userId));
    return { deletedId: userId };
  }, options);
}

/**
 * Admin-only user creation that inserts a user without mutating the active AUTH_SESSION.
 */
export function adminCreateUser({ name, email, password, role = "customer" }, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const trimmedName = String(name || "").trim();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!trimmedName) {
      throw new ApiError(400, "Full name is required", "VALIDATION_ERROR");
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new ApiError(400, "Please enter a valid email address", "VALIDATION_ERROR");
    }
    if (!password || password.length < 6) {
      throw new ApiError(
        400,
        "Password must be at least 6 characters",
        "VALIDATION_ERROR",
      );
    }
    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      throw new ApiError(409, "An account with this email already exists", "EMAIL_EXISTS");
    }

    const newUser = {
      _id: `usr-${Date.now()}-${Math.floor(10 + Math.random() * 90)}`,
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: role === "admin" ? "admin" : "customer",
      createdAt: new Date().toISOString(),
      addresses: [],
    };

    saveUsers([...users, newUser]);
    return sanitizeUser(newUser);
  }, options);
}
