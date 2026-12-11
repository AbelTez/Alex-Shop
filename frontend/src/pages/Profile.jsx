import { useState } from "react";
import {
  HiOutlineMapPin,
  HiOutlineShoppingBag,
  HiOutlineUser,
} from "react-icons/hi2";
import { RiDeleteBin3Line } from "react-icons/ri";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/authContext";
import MyOrder from "./MyOrder";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
const EMPTY_ADDRESS = {
  label: "Home",
  firstName: "",
  lastName: "",
  address: "",
  city: "",
  postalCode: "",
  country: "",
  phone: "",
  isDefault: false,
};

function ProfileInfoPanel({ user, onUpdateProfile, onChangePassword }) {
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({ name, email });
      toast.success("Profile updated!");
    } catch (err) {
      toast.error(err?.message || "Could not update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setIsChangingPassword(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully.");
    } catch (err) {
      toast.error(err?.message || "Could not change password.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleProfileSave}
        className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
      >
        <h2 className="text-xl font-bold text-gray-900">Account Details</h2>
        <p className="mt-1 text-sm text-gray-500">
          Manage your display name and contact email.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
            >
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSavingProfile}
          className="mt-6 rounded-xl bg-black px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-50"
        >
          {isSavingProfile ? "Saving..." : "Save Changes"}
        </button>
      </form>

      <form
        onSubmit={handlePasswordSubmit}
        className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
      >
        <h2 className="text-xl font-bold text-gray-900">Change Password</h2>
        <p className="mt-1 text-sm text-gray-500">
          Keep your account secure with a strong password.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="current-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isChangingPassword}
          className="mt-6 rounded-xl border border-black px-6 py-2.5 text-sm font-semibold text-black transition hover:bg-black hover:text-white disabled:opacity-50"
        >
          {isChangingPassword ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}

function AddressesPanel({
  addresses = [],
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
}) {
  const [editingAddress, setEditingAddress] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const openNewForm = () => {
    setEditingAddress({ ...EMPTY_ADDRESS, isDefault: addresses.length === 0 });
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await onSaveAddress(editingAddress);
      toast.success(
        editingAddress._id ? "Address updated!" : "Address saved!",
      );
      setEditingAddress(null);
    } catch (err) {
      toast.error(err?.message || "Could not save address.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Saved Addresses</h2>
            <p className="mt-1 text-sm text-gray-500">
              Use saved shipping addresses for faster checkout.
            </p>
          </div>
          {!editingAddress && (
            <button
              type="button"
              onClick={openNewForm}
              className="rounded-xl bg-black px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800"
            >
              Add Address
            </button>
          )}
        </div>

        {editingAddress && (
          <form
            onSubmit={handleFormSubmit}
            className="mt-6 space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-5"
          >
            <h3 className="text-base font-bold text-gray-900">
              {editingAddress._id ? "Edit Address" : "New Shipping Address"}
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Label (e.g., Home, Office)
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.label}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      label: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Phone
                </label>
                <input
                  type="text"
                  value={editingAddress.phone}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      phone: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.firstName}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      firstName: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.lastName}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      lastName: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.address}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      address: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.city}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      city: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Postal Code
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.postalCode}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      postalCode: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Country
                </label>
                <input
                  type="text"
                  required
                  value={editingAddress.country}
                  onChange={(e) =>
                    setEditingAddress({
                      ...editingAddress,
                      country: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={Boolean(editingAddress.isDefault)}
                onChange={(e) =>
                  setEditingAddress({
                    ...editingAddress,
                    isDefault: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
              />
              Set as default shipping address
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-black px-5 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "Save Address"}
              </button>
              <button
                type="button"
                onClick={() => setEditingAddress(null)}
                className="rounded-xl border border-gray-300 bg-white px-5 py-2 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:border-black"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {addresses.length === 0 ? (
          <p className="mt-6 text-sm text-gray-500">
            No saved addresses yet. Add an address to prefill checkout.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr._id}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  addr.isDefault
                    ? "border-black bg-gray-50/60"
                    : "border-gray-200 bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-gray-900">
                      {addr.label || "Address"}
                    </span>
                    {addr.isDefault && (
                      <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-gray-700">
                    {addr.firstName} {addr.lastName}
                  </p>
                  <p className="text-sm text-gray-600">{addr.address}</p>
                  <p className="text-sm text-gray-600">
                    {addr.city}, {addr.postalCode}
                  </p>
                  <p className="text-sm text-gray-600">{addr.country}</p>
                  {addr.phone && (
                    <p className="mt-1 text-xs text-gray-400">{addr.phone}</p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3 text-xs font-semibold">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        void onSetDefaultAddress(addr._id).then(() =>
                          toast.success("Default address updated."),
                        );
                      }}
                      className="text-blue-600 hover:underline"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingAddress({ ...addr })}
                    className="text-gray-700 hover:text-black hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void onDeleteAddress(addr._id).then(() =>
                        toast.info("Address deleted."),
                      );
                    }}
                    aria-label={`Delete ${addr.label} address`}
                    className="ml-auto inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                  >
                    <RiDeleteBin3Line className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Profile() {
  useDocumentMeta({
    title: "My Account",
    description:
      "Manage your Rabbit Store profile, saved addresses, and order history.",
    noIndex: true,
  });

  const {
    user,
    isAdmin,
    logout,
    updateProfile,
    changePassword,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get("tab") || "orders";

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next);
  };

  const handleLogout = async () => {
    await logout();
    toast.info("You have been logged out.");
    navigate("/");
  };

  const initials = String(user?.name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const tabs = [
    { id: "orders", label: "Order History", icon: HiOutlineShoppingBag },
    { id: "profile", label: "Profile Info", icon: HiOutlineUser },
    {
      id: "addresses",
      label: `Saved Addresses (${user?.addresses?.length || 0})`,
      icon: HiOutlineMapPin,
    },
  ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-gray-50">
      <div className="container mx-auto p-4 md:p-6 lg:p-8">
        <div className="flex flex-col items-start space-y-6 md:flex-row md:space-x-6 md:space-y-0">
          {/* Left Sidebar Card */}
          <div className="w-full rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:w-1/3 lg:w-1/4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-sm font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-gray-900">
                  {user?.name}
                </h1>
                <p className="truncate text-xs text-gray-500">{user?.email}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span className="rounded-full bg-gray-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-700">
                {user?.role || "customer"}
              </span>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="rounded-full bg-black px-3 py-1 text-[11px] font-semibold text-white hover:bg-gray-800"
                >
                  Admin Panel
                </Link>
              )}
            </div>

            <nav className="mt-6 space-y-1.5 border-t border-gray-100 pt-4">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                      isSelected
                        ? "bg-black text-white"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 w-full rounded-xl bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-red-600"
            >
              Logout
            </button>
          </div>

          {/* Right Panel */}
          <div className="w-full md:w-2/3 lg:w-3/4">
            {activeTab === "profile" ? (
              <ProfileInfoPanel
                key={user?._id}
                user={user}
                onUpdateProfile={updateProfile}
                onChangePassword={changePassword}
              />
            ) : activeTab === "addresses" ? (
              <AddressesPanel
                addresses={user?.addresses || []}
                onSaveAddress={saveAddress}
                onDeleteAddress={deleteAddress}
                onSetDefaultAddress={setDefaultAddress}
              />
            ) : (
              <MyOrder />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
