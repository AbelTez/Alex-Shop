import { useMemo, useState } from "react";
import { HiOutlineMegaphone } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AttributeFieldset from "../components/Marketplace/AttributeFieldset";
import { useAuth } from "../context/authContext";
import { useMarketplace } from "../context/marketplaceContext";
import { getAttributesForCategory } from "../data/attributeRegistry";
import { MARKETPLACE_LOCATIONS } from "../data/locations";
import { CATEGORY_TAXONOMY } from "../data/taxonomy";
import { useRequestMutations } from "../hooks/queries/useRequestsQueries";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { validateBuyerRequest } from "../utils/requestHelpers";

/** Only leaf categories carry a full attribute schema worth quoting against. */
function useLeafCategories() {
  return useMemo(() => {
    const parents = new Set(
      CATEGORY_TAXONOMY.map((node) => node.parentId).filter(Boolean),
    );
    return CATEGORY_TAXONOMY.filter((node) => !parents.has(node.id));
  }, []);
}

export default function PostRequestPage() {
  useDocumentMeta({
    title: "Post a Request",
    description:
      "Tell sellers what you are looking for and receive competing quotes on Rabbit Marketplace.",
  });

  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useMarketplace();
  const { createRequestMutation } = useRequestMutations();
  const leafCategories = useLeafCategories();

  const [form, setForm] = useState({
    title: "",
    description: "",
    categoryId: leafCategories[0]?.id || "",
    location: "addis-ababa",
    budgetMinUsd: "",
    budgetMaxUsd: "",
    buyerEmail: user?.email || "",
  });
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const schemaFields = useMemo(
    () => getAttributesForCategory(form.categoryId),
    [form.categoryId],
  );

  const setField = (key: keyof typeof form) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const handleCategoryChange = (categoryId: string) => {
    setForm((prev) => ({ ...prev, categoryId }));
    // Attribute keys are category-specific, so a category change resets them.
    setAttributes({});
    setErrors({});
  };

  const handleAttributeChange = (key: string, value: unknown) => {
    setAttributes((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [`attr_${key}`]: "" }));
  };

  const handleFillSample = () => {
    const phone = leafCategories.find((c) => c.id === "smartphones");
    if (phone) handleCategoryChange(phone.id);
    setForm((prev) => ({
      ...prev,
      title: "Need an unlocked Pixel 8, 256GB, under one year old",
      description:
        "Looking for an unlocked Google Pixel 8 with 256GB storage, battery health above 90%, original charger included, and a local warranty. Can collect in Bole.",
      location: "bole",
      budgetMinUsd: "550",
      budgetMaxUsd: "750",
      buyerEmail: prev.buyerEmail || "guest@example.com",
    }));
    setAttributes({
      condition: "Certified Refurbished",
      warrantyMonths: 6,
      storageGb: "256",
      ramGb: "8",
      batteryHealth: 92,
      dualSim: true,
    });
    setErrors({});
    toast.info("Sample request filled.");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const draft = {
      title: form.title,
      description: form.description,
      categoryId: form.categoryId,
      attributes,
      budgetMinUsd: form.budgetMinUsd,
      budgetMaxUsd: form.budgetMaxUsd,
      location: form.location,
    };

    const outcome = validateBuyerRequest(draft);
    const nextErrors = { ...outcome.errors };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.buyerEmail.trim())) {
      nextErrors.buyerEmail = "Enter a valid email so sellers can reach you.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error("Please correct the highlighted fields.");
      return;
    }

    try {
      const created = await createRequestMutation.mutateAsync({
        ...draft,
        budgetMinUsd: Number(form.budgetMinUsd),
        budgetMaxUsd: Number(form.budgetMaxUsd),
        buyerEmail: form.buyerEmail.trim(),
        buyerName: user?.name || "Marketplace Buyer",
      });
      toast.success("Request posted. Sellers can now send you quotes.");
      navigate(`/requests?highlight=${created._id}`);
    } catch (err) {
      const apiErrors = (err as { fieldErrors?: Record<string, string> })
        ?.fieldErrors;
      if (apiErrors) setErrors(apiErrors);
      toast.error((err as Error)?.message || "Could not post your request.");
    }
  };

  const inputClass = (key: string) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
      errors[key]
        ? "border-rabbit-red focus:border-rabbit-red"
        : "border-gray-300 focus:border-black"
    }`;

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-black text-white">
            <HiOutlineMegaphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-gray-900 sm:text-3xl">
              {t("requests.postTitle")}
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {t("requests.postSubtitle")}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-3xl bg-white p-5 shadow-sm sm:p-7"
        >
          <div>
            <label
              htmlFor="req-title"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              What are you looking for?
            </label>
            <input
              id="req-title"
              value={form.title}
              onChange={(e) => setField("title")(e.target.value)}
              aria-invalid={Boolean(errors.title)}
              className={inputClass("title")}
              placeholder="e.g. Unlocked Pixel 8, 256GB, under one year old"
            />
            {errors.title && (
              <p role="alert" className="mt-1 text-xs text-rabbit-red">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="req-description"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              Details
            </label>
            <textarea
              id="req-description"
              rows={4}
              value={form.description}
              onChange={(e) => setField("description")(e.target.value)}
              aria-invalid={Boolean(errors.description)}
              className={inputClass("description")}
              placeholder="Condition, accessories, warranty, delivery or collection, and anything else a seller needs to quote accurately."
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs text-rabbit-red">
                {errors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="req-category"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Category
              </label>
              <select
                id="req-category"
                value={form.categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className={inputClass("categoryId")}
              >
                {leafCategories.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p role="alert" className="mt-1 text-xs text-rabbit-red">
                  {errors.categoryId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="req-location"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Where do you need it?
              </label>
              <select
                id="req-location"
                value={form.location}
                onChange={(e) => setField("location")(e.target.value)}
                className={inputClass("location")}
              >
                {MARKETPLACE_LOCATIONS.filter((loc) => loc.slug !== "all").map(
                  (loc) => (
                    <option key={loc.slug} value={loc.slug}>
                      {loc.label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-budget-min"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Budget from (USD)
              </label>
              <input
                id="req-budget-min"
                type="number"
                inputMode="numeric"
                min={1}
                value={form.budgetMinUsd}
                onChange={(e) => setField("budgetMinUsd")(e.target.value)}
                aria-invalid={Boolean(errors.budgetMinUsd)}
                className={inputClass("budgetMinUsd")}
              />
              {errors.budgetMinUsd && (
                <p role="alert" className="mt-1 text-xs text-rabbit-red">
                  {errors.budgetMinUsd}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="req-budget-max"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Budget up to (USD)
              </label>
              <input
                id="req-budget-max"
                type="number"
                inputMode="numeric"
                min={1}
                value={form.budgetMaxUsd}
                onChange={(e) => setField("budgetMaxUsd")(e.target.value)}
                aria-invalid={Boolean(errors.budgetMaxUsd)}
                className={inputClass("budgetMaxUsd")}
              />
              {errors.budgetMaxUsd && (
                <p role="alert" className="mt-1 text-xs text-rabbit-red">
                  {errors.budgetMaxUsd}
                </p>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-bold text-gray-900">
              Specifications
            </h2>
            <AttributeFieldset
              fields={schemaFields}
              values={attributes}
              errors={errors}
              onChange={handleAttributeChange}
              idPrefix="req-attr"
            />
          </div>

          <div>
            <label
              htmlFor="req-email"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              Your email
            </label>
            <input
              id="req-email"
              type="email"
              value={form.buyerEmail}
              onChange={(e) => setField("buyerEmail")(e.target.value)}
              aria-invalid={Boolean(errors.buyerEmail)}
              className={inputClass("buyerEmail")}
            />
            {errors.buyerEmail && (
              <p role="alert" className="mt-1 text-xs text-rabbit-red">
                {errors.buyerEmail}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-5">
            <button
              type="submit"
              disabled={createRequestMutation.isPending}
              className="rounded-full bg-black px-7 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
            >
              {createRequestMutation.isPending
                ? "Posting…"
                : t("requests.postCta")}
            </button>
            <button
              type="button"
              onClick={handleFillSample}
              className="rounded-full border border-gray-300 px-5 py-3 text-xs font-semibold text-gray-800 transition hover:border-black"
            >
              Fill Sample Request
            </button>
            <p className="text-xs text-gray-500">
              Open for {14} days · sellers bid in USD
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
