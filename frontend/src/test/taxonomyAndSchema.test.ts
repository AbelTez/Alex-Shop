import { describe, expect, it } from "vitest";
import {
  CATEGORY_ATTRIBUTE_SCHEMAS,
  formatAttributeValue,
  getAttributesForCategory,
  getFilterableAttributesForCategory,
  validateAttributesForCategory,
  type AttributeFieldSchema,
} from "../data/attributeRegistry.ts";
import {
  CATEGORY_TAXONOMY,
  getCategoryBreadcrumbs,
  getCategoryById,
  getCategoryTree,
  getChildCategories,
  getDescendantCategoryIds,
  getRootCategories,
  type CategoryNode,
} from "../data/taxonomy.ts";

describe("Category taxonomy and attribute schema registry", () => {
  it("resolves nested parent-child taxonomy and descendant IDs", () => {
    const roots = getRootCategories();
    expect(roots.map((n) => n.id)).toEqual([
      "fashion",
      "electronics",
      "vehicles",
      "services",
    ]);

    const fashionChildren = getChildCategories("fashion");
    expect(fashionChildren.map((n) => n.id)).toEqual([
      "top-wear",
      "bottom-wear",
      "accessories",
    ]);

    expect(getDescendantCategoryIds("fashion")).toEqual([
      "fashion",
      "top-wear",
      "bottom-wear",
      "accessories",
    ]);
    expect(getCategoryBreadcrumbs("smartphones").map((n) => n.id)).toEqual([
      "electronics",
      "smartphones",
    ]);
    expect(getCategoryTree()).toHaveLength(4);
    expect(getCategoryById("Top Wear")?.id).toBe("top-wear");
  });

  it("inherits parent attributes and supports adding a new category via data only", () => {
    const extendedTaxonomy: CategoryNode[] = [
      ...CATEGORY_TAXONOMY,
      {
        id: "cameras",
        name: "Cameras",
        slug: "cameras",
        parentId: "electronics",
        defaultFulfillmentType: "buy_now",
        description: "Mirrorless and DSLR cameras.",
        order: 3,
      },
    ];

    const extendedSchemas: Record<string, readonly AttributeFieldSchema[]> = {
      ...CATEGORY_ATTRIBUTE_SCHEMAS,
      cameras: [
        {
          key: "megapixels",
          label: "Resolution",
          type: "number",
          unit: "MP",
          min: 10,
          max: 150,
          required: true,
          filterable: true,
          showInSpecs: true,
        },
        {
          key: "sensorFormat",
          label: "Sensor Format",
          type: "select",
          options: ["Full Frame", "APS-C", "Micro Four Thirds"],
          required: true,
          filterable: true,
          showInSpecs: true,
        },
      ],
    };

    const fields = getAttributesForCategory(
      "cameras",
      extendedTaxonomy,
      extendedSchemas,
    );
    // Inherits electronics condition + warrantyMonths AND defines cameras fields
    expect(fields.map((f) => f.key)).toEqual([
      "condition",
      "warrantyMonths",
      "megapixels",
      "sensorFormat",
    ]);

    const filterable = getFilterableAttributesForCategory(
      "cameras",
      extendedTaxonomy,
      extendedSchemas,
    );
    expect(filterable.map((f) => f.key)).toEqual([
      "condition",
      "megapixels",
      "sensorFormat",
    ]);

    const bad = validateAttributesForCategory(
      "cameras",
      { condition: "Brand New", megapixels: 5 },
      extendedTaxonomy,
      extendedSchemas,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.megapixels).toContain("at least 10");
    expect(bad.errors.sensorFormat).toContain("required");

    const good = validateAttributesForCategory(
      "cameras",
      {
        condition: "Brand New",
        warrantyMonths: 24,
        megapixels: 45,
        sensorFormat: "Full Frame",
      },
      extendedTaxonomy,
      extendedSchemas,
    );
    expect(good.valid).toBe(true);
    expect(
      formatAttributeValue(
        fields.find((f) => f.key === "megapixels")!,
        45,
      ),
    ).toBe("45 MP");
  });

  it("validates select enums, booleans, and multiselect values accurately", () => {
    const res = validateAttributesForCategory("plumbing", {
      yearsExperience: 7,
      emergencyAvailable: "yes",
      specialty: ["Laser Beams"],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.emergencyAvailable).toBeTruthy();
    expect(res.errors.specialty).toContain("Laser Beams");
  });
});
