import { useState } from "react";
import { HiOutlineUserGroup, HiOutlineXMark } from "react-icons/hi2";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext";

/**
 * Lets a reviewer move between the three sides of the marketplace without
 * typing credentials. This is a demo affordance layered on top of the real
 * sign-in flow — it calls the same `login` mutation as the login form, so
 * nothing here bypasses authentication.
 */

const DEMO_ROLES = [
  {
    id: "buyer",
    label: "Buyer",
    description: "Browse, cart, checkout, orders",
    email: "guest@example.com",
    password: "password123",
    landing: "/",
  },
  {
    id: "seller",
    label: "Seller",
    description: "Bole Tech Hub merchant dashboard",
    email: "seller@rabbitstore.com",
    password: "seller123",
    landing: "/seller/dashboard",
  },
  {
    id: "admin",
    label: "Admin",
    description: "Moderation, monetization, payouts",
    email: "admin@rabbitstore.com",
    password: "admin123",
    landing: "/admin",
  },
];

export default function DemoRoleSwitcher() {
  const { user, login, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState("");

  // Admin outranks the seller mapping, so check it first.
  const activeRoleId = !user
    ? ""
    : isAdmin
      ? "admin"
      : user.email === "seller@rabbitstore.com"
        ? "seller"
        : "buyer";

  const handleSwitch = async (role) => {
    if (pendingRole) return;
    setPendingRole(role.id);

    try {
      if (user) await logout();
      await login({ email: role.email, password: role.password });
      toast.success(`Signed in as ${role.label}`);
      setIsOpen(false);
      if (location.pathname !== role.landing) navigate(role.landing);
    } catch (err) {
      toast.error(err?.message || `Could not switch to ${role.label}.`);
    } finally {
      setPendingRole("");
    }
  };

  const handleSignOut = async () => {
    setPendingRole("signout");
    try {
      await logout();
      toast.success("Signed out");
      setIsOpen(false);
      navigate("/");
    } catch (err) {
      toast.error(err?.message || "Could not sign out.");
    } finally {
      setPendingRole("");
    }
  };

  // z-50 keeps this above the cookie consent banner, which spans the full
  // viewport bottom at z-40 and would otherwise swallow the first click a
  // reviewer makes.
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-50 print:hidden">
      {isOpen ? (
        <div
          role="group"
          aria-label="Demo role switcher"
          className="pointer-events-auto w-72 rounded-2xl border border-gray-200 bg-white/95 p-4 shadow-2xl backdrop-blur"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">
                Demo only
              </p>
              <h2 className="text-sm font-bold text-gray-900">
                Switch role
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close demo role switcher"
              className="rounded-full p-1 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
            >
              <HiOutlineXMark className="h-4 w-4" />
            </button>
          </div>

          <ul className="space-y-2">
            {DEMO_ROLES.map((role) => {
              const isActive = activeRoleId === role.id;
              return (
                <li key={role.id}>
                  <button
                    type="button"
                    onClick={() => handleSwitch(role)}
                    disabled={Boolean(pendingRole)}
                    aria-current={isActive ? "true" : undefined}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-60 ${
                      isActive
                        ? "border-black bg-black text-white"
                        : "border-gray-200 bg-white text-gray-900 hover:border-black"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{role.label}</span>
                      {pendingRole === role.id ? (
                        <span className="text-[10px] font-medium opacity-80">
                          Signing in…
                        </span>
                      ) : (
                        isActive && (
                          <span className="text-[10px] font-medium opacity-80">
                            Active
                          </span>
                        )
                      )}
                    </span>
                    <span
                      className={`mt-0.5 block text-[11px] leading-snug ${
                        isActive ? "text-white/70" : "text-gray-500"
                      }`}
                    >
                      {role.description}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
            <p className="text-[10px] leading-snug text-gray-400">
              Uses the real sign-in flow with seeded accounts.
            </p>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={Boolean(pendingRole)}
                className="shrink-0 rounded-lg border border-gray-200 px-2.5 py-1 text-[10px] font-semibold text-gray-700 transition hover:border-black hover:text-black disabled:opacity-60"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-expanded="false"
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-gray-300 bg-white/95 px-3.5 py-2 text-xs font-semibold text-gray-900 shadow-lg backdrop-blur transition hover:border-black"
        >
          <HiOutlineUserGroup className="h-4 w-4" />
          <span>Demo</span>
          {activeRoleId && (
            <span className="rounded-full bg-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {activeRoleId}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
