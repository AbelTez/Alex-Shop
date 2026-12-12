import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import { Toaster } from "sonner";
import AdminRoute from "./components/Common/AdminRoute";
import CookieConsent from "./components/Common/CookieConsent";
import ErrorBoundary from "./components/Common/ErrorBoundary";
import ProtectedRoute from "./components/Common/ProtectedRoute";
import ScrollToTop from "./components/Common/ScrollToTop";
import AdminLayout from "./components/Admin/AdminLayout";
import ComparisonDrawer from "./components/Marketplace/ComparisonDrawer";
import UserLayout from "./components/Layout/UserLayout";
import ProductDetails from "./components/Product/ProductDetails";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { MarketplaceProvider } from "./context/MarketplaceContext";
import { OrderProvider } from "./context/OrderContext";
import { ProductProvider } from "./context/ProductContext";
import { WishlistProvider } from "./context/WishlistContext";
import Collection from "./pages/Collection";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

// Code-split everything off the primary browse path (home, collections, PDP)
// so first paint does not carry checkout, account, admin, or legal pages.
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Checkout = lazy(() => import("./components/Cart/Checkout"));
const OrderConfirmationPage = lazy(() =>
  import("./pages/OrderConfirmationPage"),
);
const Profile = lazy(() => import("./pages/Profile"));
const MyOrder = lazy(() => import("./pages/MyOrder"));
const OrderDetailsPage = lazy(() => import("./pages/OrderDetailsPage"));

const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const FAQ = lazy(() => import("./pages/FAQ"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));

const BecomeSellerPage = lazy(() => import("./pages/BecomeSellerPage"));
const StorefrontPage = lazy(() => import("./pages/StorefrontPage"));
const MessagesInboxPage = lazy(() => import("./pages/MessagesInboxPage"));
const PostRequestPage = lazy(() => import("./pages/PostRequestPage"));
const MyRequestsPage = lazy(() => import("./pages/MyRequestsPage"));
const BuyerLeadsPage = lazy(() => import("./pages/seller/BuyerLeadsPage"));
const SellerDashboardPage = lazy(() =>
  import("./pages/seller/SellerDashboardPage"),
);
const ListingWizardPage = lazy(() =>
  import("./pages/seller/ListingWizardPage"),
);

const AdminHomePage = lazy(() => import("./pages/AdminHomePage"));
const ProductManagement = lazy(() => import("./pages/admin/ProductManagement"));
const ProductFormPage = lazy(() => import("./pages/admin/ProductFormPage"));
const OrderManagement = lazy(() => import("./pages/admin/OrderManagement"));
const UserManagement = lazy(() => import("./pages/admin/UserManagement"));
const CouponManagement = lazy(() => import("./pages/admin/CouponManagement"));
const MonetizationManagement = lazy(() =>
  import("./pages/admin/MonetizationManagement"),
);
const ModerationQueuePage = lazy(() =>
  import("./pages/admin/ModerationQueuePage"),
);

function LegacyProductRedirect() {
  const { id } = useParams();
  return <Navigate to={`/product/${id}`} replace />;
}

function RouteLoader() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="flex min-h-[55vh] items-center justify-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-black" />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ProductProvider>
          <MarketplaceProvider>
            <OrderProvider>
              <WishlistProvider>
                <CartProvider>
                  <BrowserRouter>
                  <ScrollToTop />
                  <Toaster position="top-right" richColors />
                  <Suspense fallback={<RouteLoader />}>
                    <Routes>
                      {/* Public storefront + guest checkout */}
                      <Route path="/" element={<UserLayout />}>
                        <Route index element={<Home />} />
                        <Route path="login" element={<Login />} />
                        <Route path="register" element={<Register />} />
                        <Route
                          path="collections/:collection"
                          element={<Collection />}
                        />
                        <Route
                          path="product/:id"
                          element={<ProductDetails />}
                        />
                        <Route
                          path="products/:id"
                          element={<LegacyProductRedirect />}
                        />
                        <Route path="wishlist" element={<Wishlist />} />
                        <Route path="checkout" element={<Checkout />} />
                        <Route
                          path="order-confirmation"
                          element={<OrderConfirmationPage />}
                        />
                        <Route
                          path="order-confirmation/:id"
                          element={<OrderConfirmationPage />}
                        />
                        <Route path="store/:slug" element={<StorefrontPage />} />
                        <Route path="messages" element={<MessagesInboxPage />} />
                        <Route
                          path="messages/:threadId"
                          element={<MessagesInboxPage />}
                        />
                        <Route
                          path="become-seller"
                          element={<BecomeSellerPage />}
                        />
                        <Route path="requests" element={<MyRequestsPage />} />
                        <Route
                          path="requests/new"
                          element={<PostRequestPage />}
                        />
                        <Route
                          path="seller/leads"
                          element={<BuyerLeadsPage />}
                        />
                        <Route
                          path="seller/dashboard"
                          element={<SellerDashboardPage />}
                        />
                        <Route
                          path="seller/listings/new"
                          element={<ListingWizardPage />}
                        />
                        <Route
                          path="seller/listings/:id/edit"
                          element={<ListingWizardPage />}
                        />

                        {/* Support & legal */}
                        <Route path="about" element={<About />} />
                        <Route path="contact" element={<Contact />} />
                        <Route path="faq" element={<FAQ />} />
                        <Route
                          path="privacy-policy"
                          element={<PrivacyPolicy />}
                        />
                        <Route path="terms" element={<Terms />} />

                        {/* Authenticated account routes */}
                        <Route element={<ProtectedRoute />}>
                          <Route path="profile" element={<Profile />} />
                          <Route path="my-orders" element={<MyOrder />} />
                          <Route
                            path="order/:id"
                            element={<OrderDetailsPage />}
                          />
                        </Route>

                        <Route path="*" element={<NotFound />} />
                      </Route>

                      {/* Admin routes */}
                      <Route element={<AdminRoute />}>
                        <Route path="/admin" element={<AdminLayout />}>
                          <Route index element={<AdminHomePage />} />
                          <Route
                            path="products"
                            element={<ProductManagement />}
                          />
                          <Route
                            path="products/new"
                            element={<ProductFormPage />}
                          />
                          <Route
                            path="products/:id/edit"
                            element={<ProductFormPage />}
                          />
                          <Route path="orders" element={<OrderManagement />} />
                          <Route path="users" element={<UserManagement />} />
                          <Route
                            path="coupons"
                            element={<CouponManagement />}
                          />
                          <Route
                            path="monetization"
                            element={<MonetizationManagement />}
                          />
                          <Route
                            path="moderation"
                            element={<ModerationQueuePage />}
                          />
                          <Route path="*" element={<NotFound />} />
                        </Route>
                      </Route>
                    </Routes>
                  </Suspense>
                  <CookieConsent />
                  <ComparisonDrawer />
                </BrowserRouter>
              </CartProvider>
            </WishlistProvider>
          </OrderProvider>
          </MarketplaceProvider>
        </ProductProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
