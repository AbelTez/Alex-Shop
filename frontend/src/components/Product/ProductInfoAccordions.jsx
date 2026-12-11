import { useState } from "react";
import { FiChevronDown } from "react-icons/fi";

export default function ProductInfoAccordions({ product, activeVariant }) {
  const [openSection, setOpenSection] = useState("details");

  const toggleSection = (key) => {
    setOpenSection((prev) => (prev === key ? "" : key));
  };

  const careItems =
    Array.isArray(product?.careInstructions) &&
    product.careInstructions.length > 0
      ? product.careInstructions
      : ["Follow garment label care instructions."];

  const sections = [
    {
      key: "details",
      title: "Fit, Material & Specifications",
      content: (
        <div className="space-y-2.5 text-sm text-gray-600">
          <div className="flex justify-between">
            <span>Brand</span>
            <span className="font-medium text-gray-900">{product.brand}</span>
          </div>
          <div className="flex justify-between">
            <span>Material</span>
            <span className="font-medium text-gray-900">{product.material}</span>
          </div>
          {product.fit && (
            <div className="flex justify-between">
              <span>Fit</span>
              <span className="font-medium text-gray-900">{product.fit}</span>
            </div>
          )}
          {product.modelInfo && (
            <div className="flex justify-between gap-4">
              <span>Model / Sizing</span>
              <span className="text-right font-medium text-gray-900">
                {product.modelInfo}
              </span>
            </div>
          )}
          {activeVariant?.sku && (
            <div className="flex justify-between">
              <span>Selected SKU</span>
              <span className="font-mono text-xs font-medium text-gray-900">
                {activeVariant.sku}
              </span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: "care",
      title: "Fabric & Care",
      content: (
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-gray-600">
          {careItems.map((line, index) => (
            <li key={`${line}-${index}`}>{line}</li>
          ))}
        </ul>
      ),
    },
    {
      key: "shipping",
      title: "Shipping & Easy Returns",
      content: (
        <div className="space-y-2 text-sm text-gray-600">
          <p>
            Free standard shipping on orders over{" "}
            <span className="font-semibold text-gray-900">$100.00</span>{" "}
            (3–7 business days). Express shipping available at checkout.
          </p>
          <p>
            Not the right fit? Return unworn items with tags within{" "}
            <span className="font-semibold text-gray-900">30 days</span> for a
            full refund or instant size exchange.
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="mt-10 divide-y divide-gray-200 rounded-3xl border border-gray-100 bg-gray-50 px-6">
      {sections.map((section) => {
        const isOpen = openSection === section.key;
        return (
          <div key={section.key} className="py-4">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleSection(section.key)}
              className="flex w-full items-center justify-between text-left text-sm font-bold uppercase tracking-wide text-gray-900"
            >
              <span>{section.title}</span>
              <FiChevronDown
                className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && <div className="mt-4">{section.content}</div>}
          </div>
        );
      })}
    </div>
  );
}
