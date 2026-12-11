import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import UserLayout from "./components/Layout/UserLayout";
import ScrollToTop from "./components/Common/ScrollToTop";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Collection from "./pages/Collection";
import MyOrder from "./pages/MyOrder";
import ProductDetails from "./components/Product/ProductDetails";
import Checkout from "./components/Cart/Checkout";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import Wishlist from "./pages/Wishlist";
import NotFound from "./pages/NotFound";
import AdminLayout from "./components/Admin/AdminLayout";
import AdminHomePage from "./pages/AdminHomePage";
import { ProductProvider } from "./context/ProductContext";
import { CartProvider } from "./context/CartContext";
import { WishlistProvider } from "./context/WishlistContext";
import { Toaster } from "sonner";

function LegacyProductRedirect() {
  const { id } = useParams();
  return <Navigate to={`/product/${id}`} replace />;
}

function App() {
  return (
    <ProductProvider>
      <WishlistProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Toaster position="top-right" richColors />
            <Routes>
              {/* user layout */}
              <Route path="/" element={<UserLayout />}>
                <Route index element={<Home />} />
                <Route path="login" element={<Login />} />
                <Route path="register" element={<Register />} />
                <Route path="profile" element={<Profile />} />
                <Route path="collections/:collection" element={<Collection />} />
                <Route path="product/:id" element={<ProductDetails />} />
                <Route path="products/:id" element={<LegacyProductRedirect />} />
                <Route path="wishlist" element={<Wishlist />} />
                <Route path="checkout" element={<Checkout />} />
                <Route
                  path="order-confirmation"
                  element={<OrderConfirmationPage />}
                />
                <Route path="order/:id" element={<OrderDetailsPage />} />
                <Route path="my-orders" element={<MyOrder />} />
                <Route path="*" element={<NotFound />} />
              </Route>

              {/* admin layout */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminHomePage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </WishlistProvider>
    </ProductProvider>
  );
}

export default App;
