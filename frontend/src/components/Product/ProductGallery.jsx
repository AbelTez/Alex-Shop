import { useCallback, useState } from "react";
import { FiChevronLeft, FiChevronRight, FiMaximize2 } from "react-icons/fi";
import { IoMdClose } from "react-icons/io";
import { useModalBehavior } from "../../hooks/useModalBehavior";

export default function ProductGallery({
  images = [],
  productName = "Product",
  discountPercent = 0,
  isNewArrival = false,
  isBestSeller = false,
}) {
  const [selectedUrl, setSelectedUrl] = useState("");
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const matchedIndex = images.findIndex((img) => img.url === selectedUrl);
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const activeImage = images[activeIndex] || { url: "", altText: productName };

  const handleClose = useCallback(() => setIsLightboxOpen(false), []);

  const handleStep = useCallback(
    (delta) => {
      if (images.length <= 1) return;
      const nextIndex = (activeIndex + delta + images.length) % images.length;
      setSelectedUrl(images[nextIndex].url);
    },
    [activeIndex, images],
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === "ArrowLeft") {
        handleStep(-1);
      } else if (event.key === "ArrowRight") {
        handleStep(1);
      }
    },
    [handleStep],
  );

  const dialogRef = useModalBehavior({
    isOpen: isLightboxOpen,
    onClose: handleClose,
    onKeyDown: handleKeyDown,
  });

  return (
    <>
      <div className="flex gap-5">
        {/* Desktop Thumbnails */}
        <div className="hidden flex-col gap-4 md:flex">
          {images.map((img, index) => {
            const isSelected = activeIndex === index;
            return (
              <button
                type="button"
                key={`${img.url}-${index}`}
                onClick={() => setSelectedUrl(img.url)}
                aria-label={`View image ${index + 1} of ${productName}`}
                className={`overflow-hidden rounded-2xl border transition-all duration-300 hover:scale-105 ${
                  isSelected
                    ? "border-black ring-2 ring-black/15"
                    : "border-gray-200 hover:border-black"
                }`}
              >
                <img
                  src={img.url}
                  alt={img.altText || `${productName} thumbnail ${index + 1}`}
                  className="h-24 w-24 object-cover"
                />
              </button>
            );
          })}
        </div>

        {/* Main Image */}
        <div className="flex-1">
          <div className="group relative overflow-hidden rounded-[28px] bg-gray-100">
            <img
              src={activeImage.url}
              alt={activeImage.altText || productName}
              onClick={() => setIsLightboxOpen(true)}
              className="h-125 w-full cursor-zoom-in object-cover transition duration-700 group-hover:scale-105 lg:h-162.5"
            />

            {/* Badges */}
            <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
              {discountPercent > 0 && (
                <span className="rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
                  -{discountPercent}%
                </span>
              )}
              {isBestSeller && (
                <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-gray-900 backdrop-blur">
                  Best Seller
                </span>
              )}
              {isNewArrival && (
                <span className="rounded-full bg-rabbit-red px-3 py-1 text-xs font-semibold text-white">
                  New
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              aria-label="Open full-screen image zoom"
              className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-2 text-xs font-semibold text-gray-900 shadow-sm backdrop-blur transition hover:bg-white"
            >
              <FiMaximize2 className="h-3.5 w-3.5" />
              Zoom
            </button>
          </div>

          {/* Mobile Thumbnails */}
          {images.length > 1 && (
            <div className="mt-4 flex gap-4 overflow-x-auto md:hidden">
              {images.map((img, index) => {
                const isSelected = activeIndex === index;
                return (
                  <button
                    type="button"
                    key={`${img.url}-mobile-${index}`}
                    onClick={() => setSelectedUrl(img.url)}
                    aria-label={`View image ${index + 1} of ${productName}`}
                    className={`min-w-20 overflow-hidden rounded-2xl border transition ${
                      isSelected ? "border-black" : "border-gray-200"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText || `${productName} view ${index + 1}`}
                      className="h-20 w-20 object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal */}
      {isLightboxOpen && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} image gallery`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm focus:outline-none"
          onClick={handleClose}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col items-center"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close image zoom"
              className="absolute right-0 top-0 z-10 rounded-full bg-white/90 p-2 text-gray-900 shadow transition hover:bg-white"
            >
              <IoMdClose className="h-6 w-6" />
            </button>

            <div className="relative flex w-full items-center justify-center">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous image"
                  className="absolute left-2 rounded-full bg-white/90 p-3 text-gray-900 shadow transition hover:bg-white"
                >
                  <FiChevronLeft className="h-5 w-5" />
                </button>
              )}

              <img
                src={activeImage.url}
                alt={activeImage.altText || productName}
                className="max-h-[75vh] w-auto rounded-2xl object-contain"
              />

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next image"
                  className="absolute right-2 rounded-full bg-white/90 p-3 text-gray-900 shadow transition hover:bg-white"
                >
                  <FiChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto">
                {images.map((img, index) => (
                  <button
                    type="button"
                    key={`${img.url}-lightbox-${index}`}
                    onClick={() => setSelectedUrl(img.url)}
                    className={`overflow-hidden rounded-xl border-2 transition ${
                      activeIndex === index
                        ? "border-white"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText || `${productName} ${index + 1}`}
                      className="h-16 w-16 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
