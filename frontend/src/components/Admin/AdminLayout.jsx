import { useState } from "react";
import { FaBars } from "react-icons/fa";
import { Outlet } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import DemoRoleSwitcher from "../Common/DemoRoleSwitcher";

export default function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  return (
    <div className="relative flex min-h-screen flex-col md:flex-row">
      {/* Mobile toggle header */}
      <div className="z-20 flex items-center bg-gray-900 p-4 text-white md:hidden">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle admin sidebar"
          className="flex items-center"
        >
          <FaBars size={24} />
          <h1 className="ml-4 text-xl font-medium">Admin Dashboard</h1>
        </button>
      </div>

      {/* Mobile backdrop overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={toggleSidebar}
        />
      )}

      {/* Sidebar (persistent on desktop, drawer on mobile) */}
      <aside
        className={`fixed left-0 top-0 z-30 min-h-screen w-64 transform bg-gray-900 text-white transition-transform duration-300 md:static md:translate-x-0 ${
          isSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full max-md:invisible"
        }`}
      >
        <AdminSidebar onNavigate={() => setIsSidebarOpen(false)} />
      </aside>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-auto bg-gray-50 p-6">
        <Outlet />
      </main>
      <DemoRoleSwitcher />
    </div>
  );
}
