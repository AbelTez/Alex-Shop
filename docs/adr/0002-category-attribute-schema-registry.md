# 0002 — Category attribute schemas as a data registry

**Status:** Accepted · **Date:** 2026-12-12

## Context

Different categories need genuinely different fields. A t-shirt has size and
colour; a phone has storage, RAM, and condition; a car has year, mileage,
transmission, and fuel type; a plumber has an hourly rate and a service radius.

Three separate surfaces need these definitions and must agree:

1. The seller's listing form — which inputs to render, with what validation.
2. The category's filter sidebar — which facets to offer, and their options.
3. The listing detail page — which specifications to tabulate.

The tempting implementation is a `switch (categoryId)` in each of those three
places. That looks dynamic and is not: three copies drift, and adding a category
means editing code in three files.

## Decision

`src/data/attributeRegistry.ts` holds `CATEGORY_ATTRIBUTE_SCHEMAS`: per category,
an array of field definitions with `key`, `label`, `type`
(`select | multiselect | number | text | boolean`), `unit`, `options`, `required`,
`filterable`, and `showInSpecs`.

Three accessors project the same schema for the three consumers:

- `getAttributesForCategory()` → the form
- `getFilterableAttributesForCategory()` → the facets
- `getSpecAttributesForCategory()` → the spec table

Child categories inherit ancestor schemas through `CATEGORY_TAXONOMY` and may
override individual keys by repeating the `key`. Validation
(`validateAttributesForCategory`) and display formatting
(`formatAttributeValue`) are derived from the same definitions, so units and
booleans render consistently everywhere.

Attribute filters travel in the URL under an `attr_` prefix, which keeps a
filtered view shareable and back-navigable without the query layer needing to
know what any particular attribute means.

## Consequences

**Good.** Adding a category is a data change. The registry is also the natural
place for an admin-facing schema editor later — the UI for editing the schemas is
itself a schema-driven form.

**Good.** It is directly testable. `roadmapGates.test.ts` asserts that every leaf
category has a schema, that every `select`/`multiselect` field has options, and
that no seed listing uses an attribute key its category does not declare — the
last of which catches typos that would otherwise silently render an empty spec
row.

**Costs.** The schema is a second type system layered on TypeScript, and the two
can disagree: `attributes` is a loose record, so a field's declared `type` is
enforced at validation time rather than compile time. Narrowing that would mean
generating types from the registry, which was not worth it at this size.

**Costs.** Inheritance through the taxonomy makes "which fields does this category
actually have?" a computed question rather than a readable one. The accessors
exist so no caller has to reimplement that walk.
