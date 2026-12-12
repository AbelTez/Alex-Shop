import type { AttributeFieldSchema } from "../../data/attributeRegistry.ts";

/**
 * Renders a category's attribute schema as form inputs.
 *
 * The same registry drives the seller listing form, the filter facets, and the
 * buyer request form, so adding a category never means writing new inputs.
 * (ListingWizardPage still renders its own copy inline and could adopt this.)
 */
export default function AttributeFieldset({
  fields,
  values,
  errors = {},
  onChange,
  idPrefix = "attr",
}: {
  fields: readonly AttributeFieldSchema[];
  values: Record<string, unknown>;
  errors?: Record<string, string>;
  onChange: (key: string, value: unknown) => void;
  idPrefix?: string;
}) {
  if (fields.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-500">
        This category has no extra specifications.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const error = errors[`attr_${field.key}`];
        const raw = values[field.key];
        const describedBy = error ? `${id}-error` : undefined;
        const baseClass = `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
          error
            ? "border-rabbit-red focus:border-rabbit-red"
            : "border-gray-300 focus:border-black"
        }`;

        return (
          <div
            key={field.key}
            className={field.type === "multiselect" ? "sm:col-span-2" : ""}
          >
            <label
              htmlFor={id}
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              {field.label}
              {field.unit ? ` (${field.unit})` : ""}
              {field.required && <span aria-hidden="true"> *</span>}
            </label>

            {field.type === "select" && (
              <select
                id={id}
                value={String(raw ?? "")}
                onChange={(e) => onChange(field.key, e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                className={baseClass}
              >
                <option value="">Any</option>
                {(field.options || []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}

            {field.type === "multiselect" && (
              <div
                role="group"
                aria-labelledby={`${id}-legend`}
                className="flex flex-wrap gap-2"
              >
                <span id={`${id}-legend`} className="sr-only">
                  {field.label}
                </span>
                {(field.options || []).map((option) => {
                  const selected = Array.isArray(raw) && raw.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        const current = Array.isArray(raw) ? [...raw] : [];
                        onChange(
                          field.key,
                          selected
                            ? current.filter((item) => item !== option)
                            : [...current, option],
                        );
                      }}
                      className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                        selected
                          ? "border-black bg-black text-white"
                          : "border-gray-300 bg-white text-gray-800 hover:border-black"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            )}

            {field.type === "number" && (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={field.min}
                max={field.max}
                placeholder={field.placeholder}
                value={raw === undefined || raw === null ? "" : String(raw)}
                onChange={(e) =>
                  onChange(
                    field.key,
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                className={baseClass}
              />
            )}

            {field.type === "text" && (
              <input
                id={id}
                type="text"
                placeholder={field.placeholder}
                value={String(raw ?? "")}
                onChange={(e) => onChange(field.key, e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                className={baseClass}
              />
            )}

            {field.type === "boolean" && (
              <label
                htmlFor={id}
                className="flex items-center gap-2.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800"
              >
                <input
                  id={id}
                  type="checkbox"
                  checked={Boolean(raw)}
                  onChange={(e) => onChange(field.key, e.target.checked)}
                  className="h-4 w-4 rounded border-gray-400 accent-black"
                />
                Yes
              </label>
            )}

            {error && (
              <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-rabbit-red">
                {error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
