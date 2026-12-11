import { useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import {
  formatAttributeValue,
  getSpecAttributesForCategory,
} from "../../data/attributeRegistry";

export default function ProductInfoAccordions({ product, activeVariant }) {
  const [openSection, setOpenSection] = useState("details");

  const toggleSection = (key) => {
    setOpenSection((prev) => (prev === key ? "" : key));
  };

  const careItems =
    Array.isArray(product?.careInstructions) &&
    product.careInstructions.length > 0
      ? product.careInstructions
      : [];

  const schemaFields = getSpecAttributesForCategory(
    product?.categoryId || product?.category || "",
  );

  const schemaRows = schemaFields
    .map((field) => {
      const rawValue =
        product?.attributes?.[field.key] ?? product?.[field.key];
      if (rawValue === undefined || rawValue === null || rawValue === "") {
        return null;
      }
      return {
        key: field.key,
        label: field.label,
        value: formatAttributeValue(field, rawValue),
      };
    })
    .filter(Boolean);

  const sections = [
    {
      key: "details",
      title: "Specifications & Details",
      content: (
        <div className="space-y-2.5 text-sm text-gray-600">
          {product?.brand && (
            <div className="flex justify-between">
              <span>Brand / Provider</span>
              <span className="font-medium text-gray-900">{product.brand}</span>
            </div>
          )}
          {schemaRows.map((row) => (
            <div key={row.key} className="flex justify-between gap-4">
              <span>{row.label}</span>
              <span className="text-right font-medium text-gray-900">
                {row.value}
              </span>
            </div>
          ))}
          {product?.modelInfo && (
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
    ...(careItems.length > 0
      ? [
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
        ]
      : []),
    {
      key: "shipping",
      title:
        product?.fulfillmentType === "buy_now" || !product?.fulfillmentType
          ? "Shipping & Easy Returns"
          : "Marketplace Fulfillment & Safety",
      content:
        product?.fulfillmentType === "contact_seller" ? (
          <div className="space-y-2 text-sm text-gray-600">
            <p>
              Direct seller deal — inspect the item in person and agree on terms
              before releasing payment.
            </p>
            <p>
              Verified seller profiles and escrow handoffs keep classified
              transactions transparent.
            </p>
          </div>
        ) : product?.fulfillmentType === "booking" ? (
          <div className="space-y-2 text-sm text-gray-600">
            <p>
              Service areas:{" "}
              <span className="font-semibold text-gray-900">
                {(product.serviceArea || []).join(", ") || "Local metro"}
              </span>
              .
            </p>
            <p>
              Confirm your time window and rate directly on the listing page
              before onsite arrival.
            </p>
          </div>
        ) : (
          <div className="space-y-2 text-sm text-gray-600">
            <p>
              Free standard shipping on orders over{" "}
              <span className="font-semibold text-gray-900">$100.00</span>{" "}
              (3–7 business days). Express shipping available at checkout.
            </p>
            <p>
              Not the right fit? Return unworn items with tags within{" "}
              <span className="font-semibold text-gray-900">30 days</span> for
              a full refund or instant size exchange.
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
