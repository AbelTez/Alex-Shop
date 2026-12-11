import { useCallback, useEffect, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import { toast } from "sonner";
import * as authApi from "../../api/authApi";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../../api/mockClient";
import { useAuth } from "../../context/authContext";

export default function UserManagement() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "customer",
  });
  const [isCreating, setIsCreating] = useState(false);

  const fetchUsers = useCallback((delayMs = 0) => {
    return authApi
      .getUsers({ delayMs })
      .then((list) => {
        setUsers(list);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    authApi
      .getUsers({ delayMs: 120, signal: controller.signal })
      .then((list) => {
        if (!active) return;
        setUsers(list);
        setIsLoading(false);
      })
      .catch(() => {
        if (active) setIsLoading(false);
      });

    const handleSync = () => void fetchUsers(0);
    const handleStorage = (e) => {
      if (e.key === API_STORAGE_KEYS.USERS) handleSync();
    };
    const handleInTab = (e) => {
      if (e.detail?.key === API_STORAGE_KEYS.USERS) handleSync();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, [fetchUsers]);

  const handleCreateUser = async (event) => {
    event.preventDefault();
    setIsCreating(true);
    try {
      await authApi.adminCreateUser(formData);
      setFormData({ name: "", email: "", password: "", role: "customer" });
      toast.success("User created!");
    } catch (err) {
      toast.error(err?.message || "Could not create user.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await authApi.updateUserRole(userId, role);
      toast.success("User role updated.");
    } catch (err) {
      toast.error(err?.message || "Could not update role.");
    }
  };

  const handleDeleteUser = async (target) => {
    try {
      await authApi.deleteUser(target._id);
      toast.info(`${target.name} removed.`);
    } catch (err) {
      toast.error(err?.message || "Could not delete user.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-black text-gray-900">User Management</h1>
        <p className="mt-1 text-sm text-gray-500">
          Add accounts, adjust storefront roles, and manage users.
        </p>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleCreateUser}
        className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs"
      >
        <h2 className="mb-4 text-base font-bold text-gray-900">Add New User</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Full Name"
            aria-label="New user full name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Email"
            aria-label="New user email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6)"
            aria-label="New user password"
            value={formData.password}
            onChange={(e) =>
              setFormData({ ...formData, password: e.target.value })
            }
            className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          />
          <select
            aria-label="New user role"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            className="rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
          >
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            disabled={isCreating}
            className="rounded-xl bg-black px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {isCreating ? "Adding..." : "Add User"}
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading users...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((entry) => {
                  const isSelf = entry._id === currentAdmin?._id;
                  return (
                    <tr key={entry._id} className="hover:bg-gray-50/70">
                      <td className="px-5 py-3.5 font-semibold text-gray-900">
                        {entry.name}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-600">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-gray-600">
                        {entry.email}
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Role for ${entry.name}`}
                          disabled={isSelf}
                          value={entry.role}
                          onChange={(e) =>
                            handleRoleChange(entry._id, e.target.value)
                          }
                          className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 disabled:opacity-60"
                        >
                          <option value="customer">Customer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(entry)}
                          aria-label={`Delete ${entry.name}`}
                          className="rounded-lg border border-gray-200 p-2 text-red-500 transition hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <FiTrash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
