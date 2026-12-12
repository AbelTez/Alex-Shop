import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import {
  HiOutlineBars3,
  HiOutlineChatBubbleLeftRight,
  HiOutlineHeart,
  HiOutlinePlusCircle,
  HiOutlineShoppingBag,
  HiOutlineUser,
} from "react-icons/hi2";
import { IoMdClose } from "react-icons/io";
import { toast } from "sonner";
import myLogo from "../../assets/images/logo.webp";
import { useAuth } from "../../context/authContext";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useWishlist } from "../../context/wishlistContext";
import { useChatThreadsQuery } from "../../hooks/queries/useChatQueries";
import { useModalBehavior } from "../../hooks/useModalBehavior";
import SearchBar from "../Common/SearchBar";
import CartDrawer from "./CartDrawer";
import {
  LocationSelect,
  RegionalPreferencesControls,
} from "./MarketplaceControls";

export default function NavBar() {
  const navigate = useNavigate();
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount, toggleDrawer } = useCart();
  const { t } = useMarketplace();
  const { wishlistCount } = useWishlist();
  const chatThreadsQuery = useChatThreadsQuery();
  const unreadMessagesCount = (chatThreadsQuery.data || []).reduce(
    (sum, thread) => sum + (thread.unreadByBuyer || 0),
    0,
  );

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

  const handleMobileLogout = async () => {
    await logout();
    closeNavDrawer();
    toast.info("Signed out.");
    navigate("/");
  };

  const navLinks = [
    { name: t("nav.all"), path: "/collections/all" },
    { name: t("nav.men"), path: "/collections/men" },
    { name: t("nav.women"), path: "/collections/women" },
    { name: t("nav.phones"), path: "/collections/smartphones" },
    { name: t("nav.cars"), path: "/collections/cars" },
    { name: t("nav.plumbing"), path: "/collections/plumbing" },
  ];

  const isSellerAccount = Boolean(
    user?.email?.toLowerCase().includes("seller"),
  );
  const sellPath = isSellerAccount ? "/seller/dashboard" : "/become-seller";
  const sellLabel = isSellerAccount ? t("bar.sellerHub") : t("nav.sell");
  const userInitial = user?.name ? user.name.trim()[0]?.toUpperCase() : "";

  // Rendered via document.body portal so header backdrop-blur never traps fixed overlays.
  const mobileMenuLayer = (
    <>
      <div
        onClick={closeNavDrawer}
        className={`fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
          navDrawerOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      <div
        ref={navDialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={navDrawerOpen}
        aria-hidden={!navDrawerOpen}
        aria-label="Mobile navigation"
        className={`fixed inset-y-0 left-0 z-[70] flex w-[88%] max-w-sm flex-col bg-white shadow-2xl transition-all duration-300 focus:outline-none ${
          navDrawerOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-4">
          <img
            src={myLogo}
            alt="Rabbit Store Logo"
            className="h-9 w-auto object-contain"
          />
          <button
            type="button"
            onClick={closeNavDrawer}
            aria-label="Close navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-gray-100"
          >
            <IoMdClose className="h-6 w-6 text-gray-700" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Quick Account Box */}
          <div className="rounded-2xl border border-gray-200 bg-slate-50/70 p-3.5">
            {isAuthenticated ? (
              <div className="space-y-2.5">
                <Link
                  to="/profile"
                  onClick={closeNavDrawer}
                  className="flex items-center gap-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black text-sm font-bold text-white">
                    {userInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {user?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      View profile &amp; orders →
                    </p>
                  </div>
                </Link>
                <div className="flex flex-wrap gap-2">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={closeNavDrawer}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Admin Console
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleMobileLogout}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    Logout
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={closeNavDrawer}
                  className="flex min-h-[40px] items-center justify-center rounded-xl bg-black px-3 text-xs font-bold text-white"
                >
                  {t("nav.signIn")}
                </Link>
                <Link
                  to="/register"
                  onClick={closeNavDrawer}
                  className="flex min-h-[40px] items-center justify-center rounded-xl border border-gray-300 bg-white px-3 text-xs font-bold text-gray-800"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>

          {/* Categories */}
          <div>
            <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Browse Marketplace
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={closeNavDrawer}
                  className="flex min-h-[42px] items-center rounded-xl border border-gray-100 bg-white px-3.5 text-xs font-semibold text-gray-800 transition hover:border-black hover:text-rabbit-red"
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Seller & Buyer Quick Links */}
          <div className="space-y-1.5 border-t border-gray-100 pt-4">
            <Link
              to="/seller/dashboard"
              onClick={closeNavDrawer}
              className="flex min-h-[42px] items-center justify-between rounded-xl bg-slate-900 px-4 text-xs font-bold text-white"
            >
              <span>{t("bar.sellerHub")}</span>
              <span>→</span>
            </Link>
            <Link
              to="/become-seller"
              onClick={closeNavDrawer}
              className="flex min-h-[40px] items-center rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-gray-100"
            >
              Post a Listing / Become a Seller
            </Link>
            <Link
              to="/wishlist"
              onClick={closeNavDrawer}
              className="flex min-h-[40px] items-center justify-between rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-gray-100"
            >
              <span>{t("nav.wishlist")}</span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                {wishlistCount}
              </span>
            </Link>
            <Link
              to="/my-orders"
              onClick={closeNavDrawer}
              className="flex min-h-[40px] items-center rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-gray-100"
            >
              My Orders &amp; Escrow
            </Link>
            <Link
              to="/requests"
              onClick={closeNavDrawer}
              className="flex min-h-[40px] items-center rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-gray-100"
            >
              My Requests &amp; Quotes
            </Link>
            <Link
              to="/requests/new"
              onClick={closeNavDrawer}
              className="flex min-h-[40px] items-center rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-gray-100"
            >
              Post a Request
            </Link>
          </div>

          {/* Mobile Location & Regional Preferences */}
          <div className="space-y-3 border-t border-gray-100 pt-4">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Location &amp; Display
            </p>
            <LocationSelect fullWidth />
            <RegionalPreferencesControls variant="drawer" />
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <nav aria-label="Primary">
        <div className="mx-auto max-w-7xl px-3.5 py-2.5 sm:px-5 lg:px-8">
          {/* Tier 1 Row 1 */}
          <div className="flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
            {/* Left: Mobile Menu + Brand Logo + Desktop Location */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={toggleNavDrawer}
                aria-label="Open navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100 hover:text-rabbit-red md:hidden"
              >
                <HiOutlineBars3 className="h-6 w-6" />
              </button>

              <Link
                to="/"
                className="flex shrink-0 items-center transition duration-300 hover:scale-[1.03]"
              >
                <img
                  src={myLogo}
                  alt="Rabbit Store Logo"
                  className="h-8 w-auto object-contain sm:h-9 md:h-10"
                />
              </Link>

              <div className="hidden md:block">
                <LocationSelect />
              </div>
            </div>

            {/* Center: Always-Visible Desktop Search */}
            <div className="hidden min-w-0 flex-1 md:block md:max-w-lg lg:max-w-xl">
              <SearchBar />
            </div>

            {/* Right: Sell CTA, Admin, Account, Messages, Wishlist, Cart */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <Link
                to={sellPath}
                className="hidden items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rabbit-red md:inline-flex"
              >
                <HiOutlinePlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>{sellLabel}</span>
              </Link>

              {isAdmin && (
                <Link
                  to="/admin"
                  className="hidden rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-900 transition hover:border-black sm:inline-flex"
                >
                  {t("nav.admin")}
                </Link>
              )}

              {/* Messages Inbox */}
              <Link
                to="/messages"
                aria-label={`${t("nav.messages")} (${unreadMessagesCount} unread)`}
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100 hover:text-rabbit-red"
              >
                <HiOutlineChatBubbleLeftRight className="h-5 w-5 sm:h-6 sm:w-6" />
                {unreadMessagesCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white shadow"
                  >
                    {unreadMessagesCount > 99 ? "99+" : unreadMessagesCount}
                  </span>
                )}
              </Link>

              {/* Wishlist */}
              <Link
                to="/wishlist"
                aria-label={`${t("nav.wishlist")} (${wishlistCount} ${wishlistCount === 1 ? "item" : "items"})`}
                className="relative hidden h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100 hover:text-rabbit-red sm:flex"
              >
                <HiOutlineHeart className="h-6 w-6" />
                {wishlistCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold text-white shadow">
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart */}
              <button
                type="button"
                onClick={toggleDrawer}
                aria-label={`${t("nav.cart")} (${itemCount} ${itemCount === 1 ? "item" : "items"})`}
                className="relative flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100 hover:text-rabbit-red"
              >
                <HiOutlineShoppingBag className="h-5 w-5 sm:h-6 sm:w-6" />
                {itemCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rabbit-red px-1 text-[10px] font-bold text-white shadow">
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </button>

              {/* Profile / Sign In */}
              {isAuthenticated ? (
                <Link
                  to="/profile"
                  aria-label={`Account profile (${user?.name})`}
                  title={user?.name}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-gray-100"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black text-xs font-bold text-white">
                    {userInitial}
                  </span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  aria-label={t("nav.signIn")}
                  className="flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 hover:text-rabbit-red"
                >
                  <HiOutlineUser className="h-5 w-5 sm:h-6 sm:w-6" />
                  <span className="hidden text-xs font-semibold xl:inline">
                    {t("nav.signIn")}
                  </span>
                </Link>
              )}
            </div>
          </div>

          {/* Mobile Row 2: Inline Search + Compact Location Chip */}
          <div className="mt-2 flex items-center gap-2 md:hidden">
            <div className="min-w-0 flex-1">
              <SearchBar compact />
            </div>
            <LocationSelect compact />
          </div>
        </div>
      </nav>

      <CartDrawer />

      {typeof document !== "undefined"
        ? createPortal(mobileMenuLayer, document.body)
        : mobileMenuLayer}
    </>
  );
}
