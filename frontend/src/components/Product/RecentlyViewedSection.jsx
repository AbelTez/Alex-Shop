import { useRecentlyViewed } from "../../hooks/useRecentlyViewed";
import ProductGrid from "./ProductGrid";

export default function RecentlyViewedSection({
  excludeProductId = "",
  limit = 4,
  title = "Recently Viewed",
}) {
  const { recentProducts } = useRecentlyViewed(excludeProductId, limit);

  if (recentProducts.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-gray-900">
          {title}
        </h2>
        <span className="text-xs uppercase tracking-widest text-gray-400">
          Your History
        </span>
      </div>
      <ProductGrid products={recentProducts} />
    </section>
  );
}
