import {
  FaBoxOpen,
  FaChartBar,
  FaClipboardList,
  FaCoins,
  FaShieldAlt,
  FaSignOutAlt,
  FaStore,
  FaTags,
  FaUser,
} from "react-icons/fa";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext";

export default function AdminSidebar({ onNavigate }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    toast.info("Signed out.");
    navigate("/");
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center space-x-2 rounded px-4 py-3 text-sm font-medium transition ${
      isActive
        ? "bg-gray-700 text-white"
        : "text-gray-300 hover:bg-gray-700 hover:text-white"
    }`;

  return (
    <div className="p-6">
      <div className="mb-6">
        <Link
          to="/admin"
          onClick={onNavigate}
          className="text-2xl font-medium text-white"
        >
          Rabbit
        </Link>
      </div>

      <h2 className="mb-6 text-center text-lg font-medium text-gray-200">
        Admin Panel
      </h2>

      <nav className="flex flex-col space-y-2">
        <NavLink to="/admin" end onClick={onNavigate} className={navItemClass}>
          <FaChartBar />
          <span>Overview</span>
        </NavLink>
        <NavLink to="/admin/users" onClick={onNavigate} className={navItemClass}>
          <FaUser />
          <span>Users</span>
        </NavLink>
        <NavLink
          to="/admin/products"
          onClick={onNavigate}
          className={navItemClass}
        >
          <FaBoxOpen />
          <span>Products</span>
        </NavLink>
        <NavLink to="/admin/orders" onClick={onNavigate} className={navItemClass}>
          <FaClipboardList />
          <span>Orders</span>
        </NavLink>
        <NavLink
          to="/admin/coupons"
          onClick={onNavigate}
          className={navItemClass}
        >
          <FaTags />
          <span>Coupons</span>
        </NavLink>
        <NavLink
          to="/admin/monetization"
          onClick={onNavigate}
          className={navItemClass}
        >
          <FaCoins />
          <span>Monetization</span>
        </NavLink>
        <NavLink
          to="/admin/moderation"
          onClick={onNavigate}
          className={navItemClass}
        >
          <FaShieldAlt />
          <span>Moderation</span>
        </NavLink>
        <NavLink to="/" onClick={onNavigate} className={navItemClass}>
          <FaStore />
          <span>Back to Store</span>
        </NavLink>

        <div className="pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center space-x-2 rounded bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600"
          >
            <FaSignOutAlt />
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
