import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import { useProducts } from "../../context/productContext";
import {
  getProductDisplayImages,
  getProductPriceRange,
} from "../../utils/productHelpers";

export default function NewArrivals() {
  const scrollRef = useRef(null);
  const { publishedProducts, isLoading } = useProducts();

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const newArrivals = useMemo(() => {
    const flagged = publishedProducts.filter((product) => product.isNewArrival);
    return flagged.length > 0 ? flagged : publishedProducts.slice(0, 8);
  }, [publishedProducts]);

  const updateButtons = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;

    setCanScrollLeft(container.scrollLeft > 0);
    setCanScrollRight(
      container.scrollLeft < container.scrollWidth - container.clientWidth - 5,
    );
  }, []);

  const scroll = (direction) => {
    const container = scrollRef.current;
    if (!container) return;

    container.scrollBy({
      left: direction === "left" ? -320 : 320,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    updateButtons();
    container.addEventListener("scroll", updateButtons);
    window.addEventListener("resize", updateButtons);

    return () => {
      container.removeEventListener("scroll", updateButtons);
      window.removeEventListener("resize", updateButtons);
    };
  }, [updateButtons, newArrivals.length]);

  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10 flex items-end justify-between">
          <div>
            <span className="text-sm font-medium uppercase tracking-[0.3em] text-gray-500">
              Latest Collection
            </span>

            <h2 className="mt-3 text-4xl font-black tracking-tight text-black md:text-5xl">
              New Arrivals
            </h2>

            <p className="mt-4 max-w-2xl text-gray-600">
              Explore newly released fashion essentials crafted for comfort and
              modern everyday style.
            </p>
          </div>

          {/* Buttons */}
          <div className="hidden gap-3 md:flex">
            <button
              type="button"
              aria-label="Scroll new arrivals left"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              className={`rounded-full border p-3 transition ${
                canScrollLeft
                  ? "bg-white hover:bg-black hover:text-white"
                  : "cursor-not-allowed opacity-40"
              }`}
            >
              <FiChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label="Scroll new arrivals right"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              className={`rounded-full border p-3 transition ${
                canScrollRight
                  ? "bg-white hover:bg-black hover:text-white"
                  : "cursor-not-allowed opacity-40"
              }`}
            >
              <FiChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Slider */}
        <div
          ref={scrollRef}
          className="flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth scrollbar-hide"
        >
          {isLoading
            ? Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={`arrival-skeleton-${idx}`}
                  className="h-95 min-w-80 animate-pulse snap-start rounded-3xl bg-gray-200 sm:min-w-100"
                />
              ))
            : newArrivals.map((product) => {
                const coverImage = getProductDisplayImages(product)[0];
                const { price } = getProductPriceRange(product);

                return (
                  <div
                    key={product._id}
                    className="group relative h-auto min-w-80 snap-start overflow-hidden rounded-3xl bg-gray-50 sm:min-w-100"
                  >
                    <div>
                      <img
                        loading="lazy"
                        decoding="async"
                        src={coverImage.url}
                        alt={coverImage.altText || product.name}
                        className="h-95 w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="absolute bottom-0 left-0 right-0 rounded-b-lg bg-black/50 p-4 text-white backdrop-blur-md">
                      <Link to={`/product/${product._id}`} className="block">
                        <h4 className="font-medium">{product.name}</h4>
                        <p className="mt-1">${price.toFixed(2)}</p>
                      </Link>
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    </section>
  );
}
