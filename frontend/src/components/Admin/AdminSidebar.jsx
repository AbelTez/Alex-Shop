import React from "react";
import { FaBoxOpen, FaClipboardList, FaSignOutAlt, FaUser , FaStore } from "react-icons/fa";
import { Link } from "react-router-dom";
import { NavLink } from "react-router-dom";
import { useNavigate } from "react-router-dom";

export default function AdminSidebar() {
      const navigate = useNavigate();

  const handleLogout = () => {
    // for now lets navigate to home page.
    navigate("/");
  }
  return (
    <div className="p-6">
        <div className="mb-6">
            <Link to="/admin" className="text-2xl font-medium">
                Rabbit
            </Link>
        </div>
        <h2 className="text-xl font-medium mb-6 text-center">Admin Panel</h2>
        <nav className="flex flex-col space-y-2">
            <NavLink to="/admin/users" className={({ isActive }) => 
              isActive ? `bg-gray-700 text-white block px-4 py-3 rounded flex items-center space-x-2`
               : `text-gray-300 hover:bg-gray-700 hover:text-white block px-4 py-3 rounded flex items-center space-x-2`}>
              <FaUser />
              <span className="ml-2">Users</span>
            </NavLink>
            <NavLink to="/admin/products" className={({ isActive }) => 
              isActive ? `bg-gray-700 text-white block px-4 py-3 rounded flex items-center space-x-2`
               : `text-gray-300 hover:bg-gray-700 hover:text-white block px-4 py-3 rounded flex items-center space-x-2`}>
              <FaBoxOpen />
              <span className="ml-2">Products</span>
            </NavLink>
            <NavLink to="/admin/orders" className={({ isActive }) => 
              isActive ? `bg-gray-700 text-white block px-4 py-3 rounded flex items-center space-x-2`
               : `text-gray-300 hover:bg-gray-700 hover:text-white block px-4 py-3 rounded flex items-center space-x-2`}>
              <FaClipboardList />
              <span className="ml-2">Orders</span>
            </NavLink>
            <NavLink to="/admin/shop" className={({ isActive }) => 
              isActive ? `bg-gray-700 text-white block px-4 py-3 rounded flex items-center space-x-2`
               : `text-gray-300 hover:bg-gray-700 hover:text-white block px-4 py-3 rounded flex items-center space-x-2`}>
              <FaStore />
              <span className="ml-2">Shop</span>
            </NavLink>
            <div className="mb-6">
                <button onClick={handleLogout} className="bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded flex items-center justify-center space-x-2">
                    <FaSignOutAlt className="mr-2" />
                    <span>Logout</span>
                </button>
            </div>
        </nav>
    </div>
  );
}
