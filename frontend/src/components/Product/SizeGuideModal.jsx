import { useState } from "react";
import { IoMdClose } from "react-icons/io";
import { useModalBehavior } from "../../hooks/useModalBehavior";

const APPAREL_SIZE_CHART = [
  { size: "S", chestIn: "35-37", waistIn: "28-30", hipIn: "35-37" },
  { size: "M", chestIn: "38-40", waistIn: "31-33", hipIn: "38-40" },
  { size: "L", chestIn: "41-43", waistIn: "34-36", hipIn: "41-43" },
  { size: "XL", chestIn: "44-46", waistIn: "37-39", hipIn: "44-46" },
  { size: "XXL", chestIn: "47-49", waistIn: "40-42", hipIn: "47-49" },
];

function convertRangeToCm(rangeStr) {
  return rangeStr
    .split("-")
    .map((val) => Math.round(Number(val) * 2.54))
    .join("-");
}

export default function SizeGuideModal({
  isOpen,
  onClose,
  category = "",
  fit = "",
  modelInfo = "",
}) {
  const [unit, setUnit] = useState("in");
  const dialogRef = useModalBehavior({ isOpen, onClose });

  if (!isOpen) return null;

  const isAccessory = category.toLowerCase() === "accessories";
  const formatVal = (val) => (unit === "cm" ? convertRangeToCm(val) : val);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs focus:outline-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-gray-100 pb-4">
          <div>
            <h2
              id="size-guide-title"
              className="text-xl font-bold text-gray-900"
            >
              Size & Fit Guide
            </h2>
            {fit && (
              <p className="mt-1 text-sm text-gray-500">
                Fit profile:{" "}
                <span className="font-medium text-gray-800">{fit}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-black"
          >
            <IoMdClose className="h-5 w-5" />
          </button>
        </div>

        {modelInfo && (
          <p className="mt-4 rounded-xl bg-gray-50 px-4 py-3 text-xs text-gray-600">
            {modelInfo}
          </p>
        )}

        {isAccessory ? (
          <div className="mt-5 rounded-2xl border border-gray-100 bg-gray-50 p-5 text-sm text-gray-600">
            <p className="font-semibold text-gray-900">Accessory Sizing</p>
            <p className="mt-2 leading-relaxed">
              Designed with adjustable straps/closures for an everyday universal
              fit. Check the product description and specifications panel for
              exact millimeter or liter dimensions.
            </p>
          </div>
        ) : (
          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Body Measurements ({unit === "in" ? "Inches" : "Centimeters"})
              </span>
              <div className="inline-flex rounded-lg border border-gray-200 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setUnit("in")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    unit === "in"
                      ? "bg-black text-white"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  IN
                </button>
                <button
                  type="button"
                  onClick={() => setUnit("cm")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    unit === "cm"
                      ? "bg-black text-white"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  CM
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-gray-100">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Chest</th>
                    <th className="px-4 py-3">Waist</th>
                    <th className="px-4 py-3">Hip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {APPAREL_SIZE_CHART.map((row) => (
                    <tr key={row.size} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        {row.size}
                      </td>
                      <td className="px-4 py-3">{formatVal(row.chestIn)}</td>
                      <td className="px-4 py-3">{formatVal(row.waistIn)}</td>
                      <td className="px-4 py-3">{formatVal(row.hipIn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
