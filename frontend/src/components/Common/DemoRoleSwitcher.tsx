import { useState } from "react";
import {
  HiOutlineChevronUp,
  HiOutlineShieldCheck,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";

const DEMO_ACCOUNTS = [
  {
    id: "buyer",
    label: "Buyer",
    subtitle: "Guest Shopper",
    email: "guest@example.com",
    password: "password123",
    destination: "/collections/all",
  },
  {
    id: "seller",
    label: "Seller",
    subtitle: "Bole Tech Hub",
    // This is the account whose _id (usr-seller-tech) owns seller-techpulse,
    // so the dashboard resolves "my store" instead of falling back.
    email: "seller@rabbitstore.com",
    password: "seller123",
    destination: "/seller/dashboard",
  },
  {
    id: "admin",
    label: "Admin",
    subtitle: "Platform Owner",
    email: "admin@rabbitstore.com",
    password: "admin123",
    destination: "/admin",
  },
] as const;

/**
 * Visible demo affordance allowing evaluators to switch between Buyer, Seller,
 * and Admin perspectives in one click while signing in through real auth APIs.
 * Full sign-in remains active at `/login`.
 */
export default function DemoRoleSwitcher() {
  const { user, isAdmin, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [busyRole, setBusyRole] = useState<string | null>(null);

  const activeEmail = user?.email?.toLowerCase() || "";
  const activeRoleLabel = isAdmin
    ? "Admin"
    : activeEmail === "seller@techhub.et" ||
        activeEmail === "seller@rabbitstore.com"
      ? "Seller"
      : activeEmail === "guest@example.com"
        ? "Buyer"
        : user
          ? user.name
          : "Guest";

  const handleSwitch = async (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setBusyRole(account.id);
    try {
      await login({ email: account.email, password: account.password });
      toast.success(
        `Demo view switched to ${account.label} (${account.subtitle}).`,
      );
      if (location.pathname !== account.destination) {
        navigate(account.destination);
      }
      setIsExpanded(false);
    } catch (err) {
      toast.error((err as Error).message || "Could not switch demo account.");
    } finally {
      setBusyRole(null);
    }
  };

  const handleSignOut = async () => {
    setBusyRole("signout");
    try {
      await logout();
      toast.success("Signed out.");
      setIsExpanded(false);
      navigate("/");
    } catch (err) {
      toast.error((err as Error).message || "Could not sign out.");
    } finally {
      setBusyRole(null);
    }
  };

  return (
    <aside
      aria-label="Demo role controls"
      className="pointer-events-none fixed bottom-4 left-4 z-50 print:hidden"
    >
      {isExpanded ? (
        <div
          role="group"
          aria-label="Demo role switcher"
          className="pointer-events-auto w-72 rounded-2xl border border-slate-300 bg-white/95 p-4 shadow-2xl backdrop-blur"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                Demo Switcher Only
              </p>
              <p className="text-xs font-bold text-slate-900">
                Current: {activeRoleLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="rounded-lg border border-gray-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-black"
            >
              Hide
            </button>
          </div>

          <div className="mt-3 space-y-1.5">
            {DEMO_ACCOUNTS.map((acc) => {
              const active =
                (acc.id === "admin" && activeRoleLabel === "Admin") ||
                (acc.id === "seller" && activeRoleLabel === "Seller") ||
                (acc.id === "buyer" && activeRoleLabel === "Buyer");
              return (
                <button
                  key={acc.id}
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleSwitch(acc)}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    active
                      ? "border-black bg-black text-white"
                      : "border-gray-200 bg-slate-50 text-slate-800 hover:border-black hover:bg-white"
                  }`}
                >
                  <span className="font-bold">{acc.label}</span>
                  <span
                    className={`text-[11px] ${
                      active ? "text-gray-300" : "text-slate-500"
                    }`}
                  >
                    {busyRole === acc.id ? "Signing in…" : acc.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500">
            <span className="flex items-start gap-1.5 leading-snug">
              <HiOutlineShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                Real login via{" "}
                <Link
                  to="/login"
                  onClick={() => setIsExpanded(false)}
                  className="font-bold text-slate-800 underline"
                >
                  Standard Sign-In
                </Link>
                .
              </span>
            </span>
            {user && (
              <button
                type="button"
                disabled={busyRole !== null}
                onClick={() => void handleSignOut()}
                className="shrink-0 rounded-lg border border-gray-200 px-2 py-1 font-semibold text-slate-700 hover:border-black disabled:opacity-50"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setIsExpanded(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-900 shadow-lg backdrop-blur hover:border-black"
        >
          <HiOutlineUserGroup className="h-4 w-4 text-rabbit-red" />
          <span>Demo Role: {activeRoleLabel}</span>
          <HiOutlineChevronUp className="h-3.5 w-3.5 text-slate-500" />
        </button>
      )}
    </aside>
  );
}
