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

export function login({ email, password }, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const user = users.find(
      (item) => item.email.toLowerCase() === String(email || "").trim().toLowerCase(),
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
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!name?.trim() || !normalizedEmail || !password) {
      throw new ApiError(400, "All fields are required", "VALIDATION_ERROR");
    }

    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      throw new ApiError(409, "An account with this email already exists", "EMAIL_EXISTS");
    }

    const newUser = {
      _id: `usr-${Date.now()}`,
      name: name.trim(),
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

export function updateProfile(userId, updates, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }

    const updated = {
      ...users[idx],
      ...(updates.name ? { name: updates.name.trim() } : {}),
      ...(updates.email ? { email: updates.email.trim().toLowerCase() } : {}),
      ...(updates.password ? { password: updates.password } : {}),
    };

    const nextUsers = [...users];
    nextUsers[idx] = updated;
    saveUsers(nextUsers);

    const safe = sanitizeUser(updated);
    const session = readApiStorage(API_STORAGE_KEYS.AUTH_SESSION, null);
    if (session?._id === userId) {
      writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safe);
    }
    return safe;
  }, options);
}

export function saveAddress(userId, addressPayload, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    const idx = users.findIndex((item) => item._id === userId);
    if (idx === -1) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }

    const existing = users[idx].addresses || [];
    const addressId = addressPayload._id || `addr-${Date.now()}`;
    const nextAddress = { ...addressPayload, _id: addressId };

    let nextAddresses = existing.some((item) => item._id === addressId)
      ? existing.map((item) => (item._id === addressId ? nextAddress : item))
      : [...existing, nextAddress];

    if (nextAddress.isDefault) {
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
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safe);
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

    const updated = {
      ...users[idx],
      addresses: (users[idx].addresses || []).filter(
        (item) => item._id !== addressId,
      ),
    };
    const nextUsers = [...users];
    nextUsers[idx] = updated;
    saveUsers(nextUsers);

    const safe = sanitizeUser(updated);
    writeApiStorage(API_STORAGE_KEYS.AUTH_SESSION, safe);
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
    return sanitizeUser(nextUsers[idx]);
  }, options);
}

export function deleteUser(userId, options = {}) {
  return simulateNetwork(() => {
    const users = loadUsers();
    saveUsers(users.filter((item) => item._id !== userId));
    return { deletedId: userId };
  }, options);
}
