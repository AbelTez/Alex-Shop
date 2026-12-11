import { useCallback, useState } from "react";
import type { Listing } from "../../types/listing";
import ProductCard from "./ProductCard";
import QuickViewModal from "./QuickViewModal";

type GridProduct = Listing & { id?: string };

export interface ProductGridProps {
  products?: GridProduct[];
  isLoading?: boolean;
  isPromotedGrid?: boolean;
}

interface QuickViewTarget {
  product: GridProduct;
  initialColor: string;
}

export default function ProductGrid({
  products = [],
  isLoading = false,
  isPromotedGrid = false,
}: ProductGridProps) {
  const [quickViewTarget, setQuickViewTarget] =
    useState<QuickViewTarget | null>(null);

  const handleOpenQuickView = useCallback(
    (product: GridProduct, initialColor: string) => {
      setQuickViewTarget({ product, initialColor });
    },
    [],
  );

  const handleCloseQuickView = useCallback(() => {
    setQuickViewTarget(null);
  }, []);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={`skeleton-${index}`}
            className="animate-pulse rounded-2xl border border-gray-100 bg-white p-4"
          >
            <div className="mb-4 h-60 w-full rounded-xl bg-gray-200" />
            <div className="mb-2 h-3 w-1/3 rounded bg-gray-200" />
            <div className="mb-2 h-4 w-3/4 rounded bg-gray-200" />
            <div className="h-4 w-1/4 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white py-12 text-center">
        <p className="text-base font-medium text-gray-600">No products found</p>
        <p className="mt-1 text-sm text-gray-400">
          Try selecting a different collection or resetting filters.
        </p>
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${
          isPromotedGrid ? "lg:grid-cols-3" : "md:grid-cols-3 lg:grid-cols-4"
        }`}
      >
        {products.map((item, index) => (
          <ProductCard
            key={`${item._id || item.id || "product"}-${index}`}
            item={item}
            isPromotedSlot={isPromotedGrid}
            onQuickView={handleOpenQuickView}
          />
        ))}
      </div>

      <QuickViewModal
        product={quickViewTarget?.product || null}
        initialColor={quickViewTarget?.initialColor || ""}
        onClose={handleCloseQuickView}
      />
    </>
  );
}
