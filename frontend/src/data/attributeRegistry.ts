import type { AttributeValue } from "../types/listing.ts";
import {
  CATEGORY_TAXONOMY,
  getCategoryBreadcrumbs,
  type CategoryNode,
} from "./taxonomy.ts";

export type AttributeFieldType =
  | "select"
  | "multiselect"
  | "number"
  | "text"
  | "boolean";

export interface AttributeFieldSchema {
  key: string;
  label: string;
  type: AttributeFieldType;
  unit?: string;
  options?: readonly string[];
  required: boolean;
  filterable: boolean;
  showInSpecs?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
}

/**
 * Single source of truth for per-category attribute definitions.
 * Child categories automatically inherit ancestor schemas from `CATEGORY_TAXONOMY`
 * and may add or override individual field keys by repeating `key`.
 */
export const CATEGORY_ATTRIBUTE_SCHEMAS: Readonly<
  Record<string, readonly AttributeFieldSchema[]>
> = {
  fashion: [
    {
      key: "gender",
      label: "Department",
      type: "select",
      options: ["Women", "Men", "Unisex"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "material",
      label: "Material",
      type: "select",
      options: ["Cotton", "Wool", "Linen", "Polyester", "Blend", "Silk", "Synthetic"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "fit",
      label: "Fit",
      type: "select",
      options: ["Regular Fit", "Slim Fit", "Relaxed Fit", "Tailored Fit", "Oversized", "One Size"],
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  "top-wear": [
    {
      key: "neckline",
      label: "Collar / Neckline",
      type: "select",
      options: ["Classic Collar", "Crew Neck", "V-Neck", "Mock Neck", "Stand Collar", "Open Front"],
      required: false,
      filterable: false,
      showInSpecs: true,
    },
  ],
  "bottom-wear": [
    {
      key: "inseamLength",
      label: "Inseam Length",
      type: "select",
      options: ["Regular (30\")", "Long (32\")", "Short (28\")", "Cropped"],
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  accessories: [
    {
      key: "fit",
      label: "Sizing",
      type: "select",
      options: ["One Size", "Adjustable", "Compact"],
      required: false,
      filterable: false,
      showInSpecs: true,
    },
  ],
  electronics: [
    {
      key: "condition",
      label: "Condition",
      type: "select",
      options: ["Brand New", "Certified Refurbished", "Open Box"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "warrantyMonths",
      label: "Warranty",
      type: "number",
      unit: "months",
      min: 0,
      max: 60,
      required: false,
      filterable: false,
      showInSpecs: true,
    },
  ],
  smartphones: [
    {
      key: "storageGb",
      label: "Storage",
      type: "select",
      unit: "GB",
      options: ["64", "128", "256", "512", "1024"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "ramGb",
      label: "RAM",
      type: "select",
      unit: "GB",
      options: ["4", "6", "8", "12", "16"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "batteryHealth",
      label: "Battery Health",
      type: "number",
      unit: "%",
      min: 50,
      max: 100,
      required: false,
      filterable: false,
      showInSpecs: true,
    },
    {
      key: "dualSim",
      label: "Dual SIM",
      type: "boolean",
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  laptops: [
    {
      key: "processor",
      label: "Processor",
      type: "text",
      placeholder: "e.g., Apple M3 Pro / Intel Core i7",
      required: true,
      filterable: false,
      showInSpecs: true,
    },
    {
      key: "ramGb",
      label: "Memory",
      type: "select",
      unit: "GB",
      options: ["8", "16", "32", "64"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "storageGb",
      label: "SSD Storage",
      type: "select",
      unit: "GB",
      options: ["256", "512", "1024", "2048"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
  ],
  vehicles: [
    {
      key: "year",
      label: "Model Year",
      type: "number",
      min: 1980,
      max: 2028,
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "transmission",
      label: "Transmission",
      type: "select",
      options: ["Automatic", "Manual"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "fuelType",
      label: "Fuel Type",
      type: "select",
      options: ["Petrol", "Diesel", "Hybrid", "Electric"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
  ],
  cars: [
    {
      key: "make",
      label: "Make",
      type: "select",
      options: ["Toyota", "Hyundai", "Suzuki", "BYD", "Volkswagen", "Honda"],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "model",
      label: "Model",
      type: "text",
      placeholder: "e.g., Corolla, Tucson, Swift",
      required: true,
      filterable: false,
      showInSpecs: true,
    },
    {
      key: "mileageKm",
      label: "Mileage",
      type: "number",
      unit: "km",
      min: 0,
      max: 999999,
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "bodyType",
      label: "Body Style",
      type: "select",
      options: ["Sedan", "SUV", "Hatchback", "Pickup"],
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  motorcycles: [
    {
      key: "engineCc",
      label: "Engine Displacement",
      type: "number",
      unit: "cc",
      min: 50,
      max: 2000,
      required: true,
      filterable: true,
      showInSpecs: true,
    },
  ],
  services: [
    {
      key: "yearsExperience",
      label: "Experience",
      type: "number",
      unit: "years",
      min: 0,
      max: 60,
      required: true,
      filterable: false,
      showInSpecs: true,
    },
    {
      key: "emergencyAvailable",
      label: "Same-Day / Emergency",
      type: "boolean",
      required: false,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "languages",
      label: "Spoken Languages",
      type: "multiselect",
      options: ["Amharic", "English", "Afan Oromo", "Tigrigna"],
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  plumbing: [
    {
      key: "specialty",
      label: "Service Scope",
      type: "multiselect",
      options: [
        "Leak Detection",
        "Pipe Installation",
        "Water Heater",
        "Drain Cleaning",
        "Pump Repair",
      ],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
    {
      key: "licensed",
      label: "Trade Certified",
      type: "boolean",
      required: false,
      filterable: true,
      showInSpecs: true,
    },
  ],
  electrical: [
    {
      key: "specialty",
      label: "Service Scope",
      type: "multiselect",
      options: [
        "Breaker Panel",
        "Solar & Inverter",
        "Full House Wiring",
        "Appliance Circuits",
      ],
      required: true,
      filterable: true,
      showInSpecs: true,
    },
  ],
};

/**
 * Resolves the effective attribute schemas for any category (inheriting ancestor
 * schemas along the taxonomy chain and allowing child schemas to override by key).
 */
export function getAttributesForCategory(
  categoryIdOrSlugOrName: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
  schemas: Readonly<Record<string, readonly AttributeFieldSchema[]>> = CATEGORY_ATTRIBUTE_SCHEMAS,
): AttributeFieldSchema[] {
  const breadcrumbs = getCategoryBreadcrumbs(categoryIdOrSlugOrName, taxonomy);
  const keysToMerge =
    breadcrumbs.length > 0
      ? breadcrumbs.map((node) => node.id)
      : [categoryIdOrSlugOrName];

  const merged = new Map<string, AttributeFieldSchema>();
  for (const schemaKey of keysToMerge) {
    const fields = schemas[schemaKey] || [];
    for (const field of fields) {
      merged.set(field.key, field);
    }
  }

  return Array.from(merged.values());
}

/** Returns only attributes marked `filterable: true` for facet sidebars and URL query filters. */
export function getFilterableAttributesForCategory(
  categoryIdOrSlugOrName: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
  schemas: Readonly<Record<string, readonly AttributeFieldSchema[]>> = CATEGORY_ATTRIBUTE_SCHEMAS,
): AttributeFieldSchema[] {
  return getAttributesForCategory(categoryIdOrSlugOrName, taxonomy, schemas).filter(
    (field) => field.filterable,
  );
}

/** Returns attributes intended for the listing detail specifications table. */
export function getSpecAttributesForCategory(
  categoryIdOrSlugOrName: string,
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
  schemas: Readonly<Record<string, readonly AttributeFieldSchema[]>> = CATEGORY_ATTRIBUTE_SCHEMAS,
): AttributeFieldSchema[] {
  return getAttributesForCategory(categoryIdOrSlugOrName, taxonomy, schemas).filter(
    (field) => field.showInSpecs !== false,
  );
}

export interface AttributeValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Validates raw form / API attribute values against the category's registered schema.
 * Drives seller forms and API payload verification without per-category switches.
 */
export function validateAttributesForCategory(
  categoryIdOrSlugOrName: string,
  values: Record<string, unknown> = {},
  taxonomy: readonly CategoryNode[] = CATEGORY_TAXONOMY,
  schemas: Readonly<Record<string, readonly AttributeFieldSchema[]>> = CATEGORY_ATTRIBUTE_SCHEMAS,
): AttributeValidationResult {
  const fields = getAttributesForCategory(categoryIdOrSlugOrName, taxonomy, schemas);
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const raw = values[field.key];
    const isEmpty =
      raw === undefined ||
      raw === null ||
      (typeof raw === "string" && raw.trim() === "") ||
      (Array.isArray(raw) && raw.length === 0);

    if (isEmpty) {
      if (field.required) {
        errors[field.key] = `${field.label} is required.`;
      }
      continue;
    }

    if (field.type === "select" && field.options) {
      const normalized = String(raw).trim();
      const matched = field.options.some(
        (opt) => opt.toLowerCase() === normalized.toLowerCase(),
      );
      if (!matched) {
        errors[field.key] = `${field.label} must be one of: ${field.options.join(", ")}.`;
      }
    } else if (field.type === "multiselect") {
      if (!Array.isArray(raw)) {
        errors[field.key] = `${field.label} must be a list of values.`;
      } else if (field.options) {
        const invalid = raw.find(
          (entry) =>
            !field.options!.some(
              (opt) => opt.toLowerCase() === String(entry).toLowerCase(),
            ),
        );
        if (invalid !== undefined) {
          errors[field.key] = `${field.label} contains an unsupported option: ${String(invalid)}.`;
        }
      }
    } else if (field.type === "number") {
      const numeric = Number(raw);
      if (!Number.isFinite(numeric)) {
        errors[field.key] = `${field.label} must be a valid number.`;
      } else {
        if (typeof field.min === "number" && numeric < field.min) {
          errors[field.key] = `${field.label} must be at least ${field.min}.`;
        } else if (typeof field.max === "number" && numeric > field.max) {
          errors[field.key] = `${field.label} must be at most ${field.max}.`;
        }
      }
    } else if (field.type === "boolean") {
      if (typeof raw !== "boolean") {
        errors[field.key] = `${field.label} must be true or false.`;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/** Formats an attribute value consistently for listing spec tables and badges. */
export function formatAttributeValue(
  field: AttributeFieldSchema,
  value: AttributeValue | undefined,
): string {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (field.unit) {
    if (field.unit === "%") return `${value}%`;
    return `${value} ${field.unit}`;
  }
  return String(value);
}
