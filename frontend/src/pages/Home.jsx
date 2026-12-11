import { useMemo } from "react";
import Hero from "../components/Layout/Hero";
import GenderCollectionSection from "../components/Product/GenderCollectionSection";
import NewArrivals from "../components/Product/NewArrivals";
import ProductDetails from "../components/Product/ProductDetails";
import ProductGrid from "../components/Product/ProductGrid";
import FeaturedCollection from "../components/Product/FeaturedCollection";
import FeaturesSection from "../components/Product/FeaturesSection";
import RecentlyViewedSection from "../components/Product/RecentlyViewedSection";
import { useProducts } from "../context/productContext";

export default function Home() {
  const { publishedProducts, isLoading } = useProducts();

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
