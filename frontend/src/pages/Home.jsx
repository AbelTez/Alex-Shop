import { useMemo } from "react";
import Hero from "../components/Layout/Hero";
import VerticalsShowcase from "../components/Marketplace/VerticalsShowcase";
import GenderCollectionSection from "../components/Product/GenderCollectionSection";
import NewArrivals from "../components/Product/NewArrivals";
import ProductDetails from "../components/Product/ProductDetails";
import ProductGrid from "../components/Product/ProductGrid";
import FeaturedCollection from "../components/Product/FeaturedCollection";
import FeaturesSection from "../components/Product/FeaturesSection";
import RecentlyViewedSection from "../components/Product/RecentlyViewedSection";
import { useProducts } from "../context/productContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Store",
  name: "Rabbit Store",
  description:
    "Modern wardrobe essentials in considered fabrics, with honest sizing and per-variant stock accuracy.",
  currenciesAccepted: "USD",
  paymentAccepted: "Credit Card, PayPal, Cash on Delivery",
  openingHours: "Mo-Fr 09:00-18:00",
};

export default function Home() {
  const { publishedProducts, isLoading } = useProducts();

  useDocumentMeta({
    title: "Modern Wardrobe Essentials",
    description:
      "Shop Rabbit Store for considered everyday essentials. Free standard shipping on domestic orders over $100, 30-day returns.",
    jsonLd: HOME_JSON_LD,
  });

  const bestSellerProduct = useMemo(
    () =>
      publishedProducts.find((item) => item.isBestSeller) ||
      publishedProducts[0] ||
      null,
    [publishedProducts],
  );

  const womenProducts = useMemo(() => {
    const womenItems = publishedProducts.filter(
      (item) => item.gender === "Women",
    );
    return womenItems.slice(0, 4);
  }, [publishedProducts]);

  return (
    <div>
      <Hero />
      <VerticalsShowcase />
      <GenderCollectionSection />
      <NewArrivals />

      <h2 className="mb-4 text-center text-3xl font-bold">Best Sellers</h2>
      <ProductDetails product={bestSellerProduct} />

      <div className="container mx-auto">
        <h2 className="mb-4 text-center text-3xl font-bold">
          Top Wears for Women
        </h2>
        <ProductGrid products={womenProducts} isLoading={isLoading} />
      </div>

      <FeaturedCollection />
      <RecentlyViewedSection />
      <FeaturesSection />
    </div>
  );
}
