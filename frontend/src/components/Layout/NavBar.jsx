import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiOutlineHeart,
  HiOutlineUser,
  HiOutlineShoppingBag,
  HiBars3BottomRight,
} from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import SearchBar from "../Common/SearchBar";
import myLogo from "../../assets/images/logo.png";
import { useCart } from "../../context/cartContext";
import { useWishlist } from "../../context/wishlistContext";
import { useModalBehavior } from "../../hooks/useModalBehavior";
import CartDrawer from "./CartDrawer";

export default function NavBar() {
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const { itemCount, toggleDrawer } = useCart();
  const { wishlistCount } = useWishlist();

  const toggleNavDrawer = useCallback(() => {
    setNavDrawerOpen((prev) => !prev);
  }, []);

  const closeNavDrawer = useCallback(() => {
    setNavDrawerOpen(false);
  }, []);

  const navDialogRef = useModalBehavior({
    isOpen: navDrawerOpen,
    onClose: closeNavDrawer,
  });

  const navLinks = [
    { name: "Men", path: "/collections/men" },
    { name: "Women", path: "/collections/women" },
    { name: "Top Wear", path: "/collections/top-wear" },
    { name: "Bottom Wear", path: "/collections/bottom-wear" },
  ];

  return (
    <>
      {/* Navbar */}
      <nav className="sticky top-0 z-40 border-b border-gray-100 bg-white/90 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-10">
          {/* Logo */}
          <Link
            to="/"
            className="flex items-center transition duration-300 hover:scale-105"
          >
            <img
              src={myLogo}
              alt="Rabbit Store Logo"
              className="h-12 w-auto object-contain md:h-14"
            />
          </Link>

          {/* Desktop Nav */}
          <div className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                className="relative text-sm font-semibold uppercase tracking-wide text-gray-700 transition duration-300 hover:text-rabbit-red after:absolute after:-bottom-1 after:left-0 after:h-[2px] after:w-0 after:bg-rabbit-red after:transition-all after:duration-300 hover:after:w-full"
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Right Side */}
          <div className="flex items-center gap-4 md:gap-5">
            {/* Search */}
            <div className="hidden md:block">
              <SearchBar />
            </div>

            {/* Admin */}
            <Link
              to="/admin"
              className="block rounded bg-black px-2 py-0.5 text-sm text-white"
            >
              Admin
            </Link>

            {/* Profile */}
            <Link
              to="/profile"
              aria-label="Account profile"
              className="rounded-full p-2 text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red"
            >
              <HiOutlineUser className="h-6 w-6" />
            </Link>

            {/* Wishlist */}
            <Link
              to="/wishlist"
              aria-label={`Open wishlist (${wishlistCount} ${wishlistCount === 1 ? "item" : "items"})`}
              className="relative rounded-full p-2 text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red"
            >
              <HiOutlineHeart className="h-6 w-6" />
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold text-white shadow">
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            {/* Cart */}
            <button
              type="button"
              onClick={toggleDrawer}
              aria-label={`Open shopping cart (${itemCount} ${itemCount === 1 ? "item" : "items"})`}
              className="relative rounded-full p-2 text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red"
            >
              <HiOutlineShoppingBag className="h-6 w-6" />

              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rabbit-red px-1 text-[10px] font-bold text-white shadow">
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </button>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={toggleNavDrawer}
              aria-label="Open navigation menu"
              className="rounded-full p-2 text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red md:hidden"
            >
              <HiBars3BottomRight className="h-7 w-7" />
            </button>
          </div>
        </div>
      </nav>

      {/* Cart Drawer */}
      <CartDrawer />

      {/* Mobile Sidebar Overlay */}
      <div
        onClick={closeNavDrawer}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
          navDrawerOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      {/* Mobile Sidebar */}
      <div
        ref={navDialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={navDrawerOpen}
        aria-hidden={!navDrawerOpen}
        aria-label="Mobile navigation"
        className={`fixed left-0 top-0 z-50 h-full w-[80%] max-w-sm bg-white shadow-2xl transition-all duration-300 focus:outline-none ${
          navDrawerOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <img
            src={myLogo}
            alt="Rabbit Store Logo"
            className="h-10 w-auto object-contain"
          />

          <button
            type="button"
            onClick={closeNavDrawer}
            aria-label="Close navigation menu"
            className="rounded-full p-2 transition hover:bg-gray-100"
          >
            <IoMdClose className="h-6 w-6 text-gray-700" />
          </button>
        </div>

        <div className="border-b border-gray-100 p-5 md:hidden">
          <SearchBar />
        </div>

        <div className="flex flex-col p-5">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              onClick={closeNavDrawer}
              className="rounded-lg px-4 py-3 text-sm font-semibold uppercase tracking-wide text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red"
            >
              {link.name}
            </Link>
          ))}
          <Link
            to="/wishlist"
            onClick={closeNavDrawer}
            className="mt-2 rounded-lg border-t border-gray-100 px-4 py-3 text-sm font-semibold uppercase tracking-wide text-gray-700 transition duration-300 hover:bg-gray-100 hover:text-rabbit-red"
          >
            Wishlist ({wishlistCount})
          </Link>
        </div>
      </div>
    </>
  );
}
