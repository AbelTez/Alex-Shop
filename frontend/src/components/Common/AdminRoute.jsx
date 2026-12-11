import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/authContext";

/**
 * UI route guard for `/admin/*`. Note: client-side `role === "admin"` in localStorage
 * is strictly a UI affordance until real server-side RBAC is added in `backend/`.
 */
export default function AdminRoute() {
  const { isAuthenticated, isAdmin, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-black" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-6 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-rabbit-red">
          403 Forbidden
        </p>
        <h1 className="mt-3 text-3xl font-black text-gray-900">
          Admin Access Required
        </h1>
        <p className="mt-2 max-w-md text-sm text-gray-500">
          Your current account does not have store administrator permissions.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
        >
          Back to Storefront
        </Link>
      </div>
    );
  }

  return <Outlet />;
}
