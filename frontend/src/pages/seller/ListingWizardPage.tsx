import { useMemo, useState } from "react";
import { HiOutlineCheckCircle, HiOutlineSparkles } from "react-icons/hi2";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import ProductCard from "../../components/Product/ProductCard.jsx";
import SellerUpgradeModal from "../../components/Seller/SellerUpgradeModal.tsx";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import { queueOfflineDraft } from "../../utils/offlineCache.ts";
import {
  formatAttributeValue,
  getAttributesForCategory,
  validateAttributesForCategory,
} from "../../data/attributeRegistry.ts";
import {
  FREE_PLAN_ACTIVE_LIMIT,
  resolveCommissionRate,
} from "../../data/monetization.ts";
import { getLocationOption, MARKETPLACE_LOCATIONS } from "../../data/locations.ts";
import {
  CATEGORY_TAXONOMY,
  getCategoryById,
  getChildCategories,
  getRootCategories,
} from "../../data/taxonomy.ts";
import { useListingByIdQuery, useListingMutations } from "../../hooks/queries/useListingsQueries.ts";
import {
  useMySellerProfileQuery,
  useSellerDashboardQuery,
} from "../../hooks/queries/useSellersQueries.ts";
import { useDocumentMeta } from "../../hooks/useDocumentMeta.js";
import type {
  AttributeValue,
  BookingListing,
  BuyNowListing,
  ContactSellerListing,
  Listing,
  ListingVariant,
} from "../../types/listing.ts";
import type { SellerPlanTier } from "../../types/monetization.ts";

const PRESET_IMAGES_BY_FLOW = {
  buy_now:
    "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=80",
  contact_seller:
    "https://images.unsplash.com/photo-1549317661-bd82d8ce0db2?w=900&q=80",
  booking:
    "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=900&q=80",
};

const WIZARD_STEPS = [
  "Category & Flow",
  "Details & Location",
  "Category Specs",
  "Pricing & Publish",
];

function WizardForm({
  sellerId,
  sellerName,
  sellerSlug,
  sellerVerified,
  sellerPlanTier,
  activeListingCount,
  activeListingLimit,
  initialListing,
}: {
  sellerId: string;
  sellerName: string;
  sellerSlug?: string;
  sellerVerified: boolean;
  sellerPlanTier: SellerPlanTier;
  activeListingCount: number;
  activeListingLimit: number | null;
  initialListing?: Listing | null;
}) {
  const navigate = useNavigate();
  const {
    isOnline,
    offlineDraftsCount,
    refreshOfflineDraftsCount,
    syncOfflineDraftsNow,
  } = useMarketplace();
  const { createListingMutation, updateListingMutation } = useListingMutations();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeHitCap, setUpgradeHitCap] = useState(false);

  const initialCatNode = getCategoryById(
    initialListing?.categoryId || initialListing?.category || "smartphones",
  );

  const [step, setStep] = useState(0);
  const [selectedParentId, setSelectedParentId] = useState(
    initialCatNode?.parentId || "electronics",
  );
  const [categoryId, setCategoryId] = useState(
    initialCatNode?.id || "smartphones",
  );

  const activeCategoryNode = getCategoryById(categoryId) || CATEGORY_TAXONOMY[0];
  const fulfillmentType = activeCategoryNode.defaultFulfillmentType;

  const [name, setName] = useState(initialListing?.name || "");
  const [description, setDescription] = useState(
    initialListing?.description || "",
  );
  const [brand, setBrand] = useState(initialListing?.brand || sellerName);
  const [locationSlug, setLocationSlug] = useState(
    getLocationOption(
      initialListing?.location?.subCity || initialListing?.location?.city || "bole",
    ).slug,
  );
  const [imageUrl, setImageUrl] = useState(
    (initialListing?.fulfillmentType === "buy_now"
      ? initialListing.variants[0]?.images?.[0]?.url
      : initialListing?.images?.[0]?.url) || "",
  );

  const [attributes, setAttributes] = useState<Record<string, AttributeValue>>(
    initialListing?.attributes || {},
  );
  const [attrErrors, setAttrErrors] = useState<Record<string, string>>({});

  // Buy-now variant builder state
  const [variants, setVariants] = useState<ListingVariant[]>(
    initialListing?.fulfillmentType === "buy_now"
      ? initialListing.variants
      : [
          {
            sku: "SKU-BLK-101",
            color: "Black",
            colorHex: "#111827",
            size: "Standard",
            price: 120,
            originalPrice: null,
            stock: 5,
            images: [{ url: PRESET_IMAGES_BY_FLOW.buy_now, altText: "Product" }],
          },
        ],
  );

  // Contact-seller fields
  const [askingPrice, setAskingPrice] = useState(
    initialListing?.fulfillmentType === "contact_seller"
      ? String(initialListing.price)
      : "25000",
  );
  const [isNegotiable, setIsNegotiable] = useState(
    initialListing?.fulfillmentType === "contact_seller"
      ? initialListing.isNegotiable
      : true,
  );
  const [condition, setCondition] = useState<ContactSellerListing["condition"]>(
    initialListing?.fulfillmentType === "contact_seller"
      ? initialListing.condition
      : "Like New",
  );
  const [contactPhone, setContactPhone] = useState(
    initialListing?.fulfillmentType === "contact_seller"
      ? initialListing.contactPhone || "+251-911-000111"
      : "+251-911-000111",
  );

  // Booking fields
  const [bookingRate, setBookingRate] = useState(
    initialListing?.fulfillmentType === "booking"
      ? String(initialListing.price)
      : "40",
  );
  const [pricingModel, setPricingModel] = useState<BookingListing["pricingModel"]>(
    initialListing?.fulfillmentType === "booking"
      ? initialListing.pricingModel
      : "hourly",
  );
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    initialListing?.fulfillmentType === "booking"
      ? initialListing.serviceArea
      : ["Bole", "Kazanchis", "Yeka"],
  );
  const [slotsText, setSlotsText] = useState(
    initialListing?.fulfillmentType === "booking"
      ? (initialListing.availabilitySlots || []).join(", ")
      : "Tomorrow · 09:00 AM, Tomorrow · 02:00 PM",
  );

  const schemaFields = useMemo(
    () => getAttributesForCategory(categoryId),
    [categoryId],
  );

  const resolvedLocation = getLocationOption(locationSlug);
  const resolvedImageUrl =
    imageUrl.trim() || PRESET_IMAGES_BY_FLOW[fulfillmentType];

  const livePreviewListing = useMemo<Listing>(() => {
    const base = {
      _id: initialListing?._id || "preview-draft",
      slug: "preview-draft",
      name: name.trim() || `Untitled ${activeCategoryNode.name}`,
      description:
        description.trim() ||
        "Your marketplace listing description updates here as you type.",
      brand: brand.trim() || sellerName,
      categoryId: activeCategoryNode.id,
      category: activeCategoryNode.name,
      status: "published" as const,
      sellerId,
      seller: {
        id: sellerId,
        name: sellerName,
        storeName: sellerName,
        slug: sellerSlug,
        city: resolvedLocation.city || "Addis Ababa",
        verified: sellerVerified,
        rating: 5.0,
      },
      location: {
        country: "Ethiopia",
        city: resolvedLocation.city || "Addis Ababa",
        subCity: resolvedLocation.subCity,
      },
      currency: "USD" as const,
      attributes,
      rating: initialListing?.rating ?? 5.0,
      numReviews: initialListing?.numReviews ?? 0,
      popularityScore: 60,
      tags: [activeCategoryNode.slug, fulfillmentType],
      createdAt: new Date().toISOString(),
    };

    if (fulfillmentType === "buy_now") {
      return {
        ...base,
        fulfillmentType: "buy_now",
        variants: variants.map((v) => ({
          ...v,
          images: [{ url: resolvedImageUrl, altText: base.name }],
        })),
      } satisfies BuyNowListing;
    }

    if (fulfillmentType === "contact_seller") {
      return {
        ...base,
        fulfillmentType: "contact_seller",
        price: Number(askingPrice) || 0,
        originalPrice: null,
        isNegotiable,
        condition,
        contactPhone,
        images: [{ url: resolvedImageUrl, altText: base.name }],
      } satisfies ContactSellerListing;
    }

    return {
      ...base,
      fulfillmentType: "booking",
      price: Number(bookingRate) || 0,
      originalPrice: null,
      pricingModel,
      serviceArea: serviceAreas,
      availabilitySlots: slotsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      durationMinutes: 90,
      images: [{ url: resolvedImageUrl, altText: base.name }],
    } satisfies BookingListing;
  }, [
    initialListing,
    name,
    description,
    brand,
    sellerName,
    activeCategoryNode,
    sellerId,
    sellerSlug,
    resolvedLocation,
    sellerVerified,
    attributes,
    fulfillmentType,
    variants,
    resolvedImageUrl,
    askingPrice,
    isNegotiable,
    condition,
    contactPhone,
    bookingRate,
    pricingModel,
    serviceAreas,
    slotsText,
  ]);

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    setAttrErrors({});
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!name.trim() || !description.trim()) {
        toast.error("Enter a listing title and description before continuing.");
        return;
      }
    }
    if (step === 2) {
      const check = validateAttributesForCategory(categoryId, attributes);
      if (!check.valid) {
        setAttrErrors(check.errors);
        toast.error("Please fill all required category specifications.");
        return;
      }
      setAttrErrors({});
    }
    setStep((s) => Math.min(s + 1, WIZARD_STEPS.length - 1));
  };

  const otherActiveCount =
    initialListing?.status === "published"
      ? Math.max(0, activeListingCount - 1)
      : activeListingCount;
  const isAtFreePublishCap =
    sellerPlanTier === "free" &&
    activeListingLimit !== null &&
    otherActiveCount >= activeListingLimit;

  const handlePersistListing = async (
    targetStatus: "draft" | "published",
    bypassLocalCap = false,
  ) => {
    const check = validateAttributesForCategory(categoryId, attributes);
    if (!check.valid && targetStatus === "published") {
      setAttrErrors(check.errors);
      setStep(2);
      toast.error("Please complete required category specs before publishing.");
      return;
    }

    if (targetStatus === "published" && !bypassLocalCap && isAtFreePublishCap) {
      setUpgradeHitCap(true);
      setUpgradeModalOpen(true);
      return;
    }

    const payload: Record<string, unknown> = {
      ...livePreviewListing,
      status: targetStatus,
    };
    if (!initialListing) {
      delete payload._id;
      delete payload.slug;
    }

    try {
      if (!initialListing && !isOnline) {
        await queueOfflineDraft(payload);
        refreshOfflineDraftsCount();
        toast.info(
          "No network signal — draft queued for background sync and will upload automatically when online.",
        );
        navigate("/seller/dashboard");
        return;
      }
      if (initialListing) {
        await updateListingMutation.mutateAsync({
          id: initialListing._id,
          updates: payload,
        });
        toast.success("Listing updated!");
      } else {
        await createListingMutation.mutateAsync(payload);
        toast.success(
          targetStatus === "published"
            ? "Listing published to marketplace!"
            : "Listing saved as draft.",
        );
      }
      navigate("/seller/dashboard");
    } catch (err) {
      const apiErr = err as Error & { code?: string; status?: number };
      if (apiErr.code === "PLAN_LIMIT_REACHED" || apiErr.status === 402) {
        setUpgradeHitCap(true);
        setUpgradeModalOpen(true);
        return;
      }
      toast.error(apiErr.message || "Could not save listing.");
    }
  };

  const isSaving =
    createListingMutation.isPending || updateListingMutation.isPending;

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Progressive Disclosure Steps */}
        <div className="space-y-6 lg:col-span-8">
          {(!isOnline || offlineDraftsCount > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <span>
                {!isOnline
                  ? "Offline signal detected: new drafts queue locally for Background Sync."
                  : `${offlineDraftsCount} offline draft(s) queued for Background Sync.`}
              </span>
              {isOnline && offlineDraftsCount > 0 && (
                <button
                  type="button"
                  onClick={() => void syncOfflineDraftsNow()}
                  className="rounded-lg bg-amber-900 px-3 py-1 font-bold text-white hover:bg-black"
                >
                  Sync Queued Drafts
                </button>
              )}
            </div>
          )}
          {sellerPlanTier === "free" && activeListingLimit !== null && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                isAtFreePublishCap
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              <div>
                <span className="font-bold">
                  Starter Free Plan · {activeListingCount} / {activeListingLimit}{" "}
                  active slots used
                </span>
                {isAtFreePublishCap && (
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Publishing another item requires Merchant Pro — saving a draft remains free.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setUpgradeHitCap(isAtFreePublishCap);
                  setUpgradeModalOpen(true);
                }}
                className="rounded-lg bg-black px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white hover:bg-gray-800"
              >
                Upgrade to Pro
              </button>
            </div>
          )}
        {/* Progress Stepper */}
        <nav aria-label="Listing wizard steps" className="grid grid-cols-4 gap-2">
          {WIZARD_STEPS.map((label, idx) => {
            const active = step === idx;
            const completed = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`rounded-2xl border px-3 py-2.5 text-left text-xs transition ${
                  active
                    ? "border-black bg-black font-bold text-white"
                    : completed
                      ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-900"
                      : "border-gray-200 bg-white font-medium text-gray-500"
                }`}
              >
                <span className="block text-[10px] opacity-75">
                  Step {idx + 1}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
          {/* STEP 1: Category & Transaction Flow */}
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Choose Category & Transaction Flow
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Category choice automatically drives specifications, facets,
                  and checkout/offer/booking mechanics.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {getRootCategories().map((parent) => {
                  const active = selectedParentId === parent.id;
                  return (
                    <button
                      key={parent.id}
                      type="button"
                      onClick={() => {
                        setSelectedParentId(parent.id);
                        const children = getChildCategories(parent.id);
                        if (children[0]) {
                          handleCategoryChange(children[0].id);
                        }
                      }}
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-black bg-slate-900 text-white"
                          : "border-gray-200 bg-slate-50 text-slate-900 hover:border-black"
                      }`}
                    >
                      <p className="text-sm font-bold">{parent.name}</p>
                      <p className="mt-1 text-xs opacity-75">
                        {parent.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Sub-Category
                </p>
                <div className="flex flex-wrap gap-2">
                  {getChildCategories(selectedParentId).map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      aria-pressed={categoryId === child.id}
                      onClick={() => handleCategoryChange(child.id)}
                      className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                        categoryId === child.id
                          ? "border-black bg-black text-white"
                          : "border-gray-300 bg-white text-slate-800 hover:border-black"
                      }`}
                    >
                      {child.name} ({child.defaultFulfillmentType.replace("_", " ")})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Basics & Location */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                Core Details & Location
              </h2>

              <div>
                <label
                  htmlFor="wizard-title"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Listing Title
                </label>
                <input
                  id="wizard-title"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`e.g., ${
                    categoryId === "smartphones"
                      ? "Samsung Galaxy A55 5G (128GB)"
                      : categoryId === "cars"
                        ? "2021 Suzuki Swift GLX — Bole"
                        : "Certified Residential Plumber"
                  }`}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="wizard-description"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="wizard-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition, inclusions, warranty, or service turnaround..."
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="wizard-brand"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Brand / Provider
                  </label>
                  <input
                    id="wizard-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="wizard-location"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Item / Service Location
                  </label>
                  <select
                    id="wizard-location"
                    value={locationSlug}
                    onChange={(e) => setLocationSlug(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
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
              </div>

              <div>
                <label
                  htmlFor="wizard-image"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Image URL (optional — uses vertical preset if blank)
                </label>
                <input
                  id="wizard-image"
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder={PRESET_IMAGES_BY_FLOW[fulfillmentType]}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-black focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* STEP 3: Schema-Driven Attributes */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {activeCategoryNode.name} Specifications
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Generated automatically from the attribute registry schema for{" "}
                  <code className="font-mono">{activeCategoryNode.id}</code>.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {schemaFields.map((field) => {
                  const val = attributes[field.key];
                  const errMsg = attrErrors[field.key];

                  return (
                    <div
                      key={field.key}
                      className={
                        field.type === "multiselect" ? "sm:col-span-2" : undefined
                      }
                    >
                      <label
                        htmlFor={`attr-input-${field.key}`}
                        className="mb-1.5 block text-xs font-semibold text-slate-700"
                      >
                        {field.label}
                        {field.unit ? ` (${field.unit})` : ""}
                        {field.required && (
                          <span className="ml-1 text-red-600">*</span>
                        )}
                      </label>

                      {field.type === "select" && field.options ? (
                        <select
                          id={`attr-input-${field.key}`}
                          value={String(val || "")}
                          onChange={(e) =>
                            setAttributes((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-black focus:outline-none"
                        >
                          <option value="">Select {field.label}</option>
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                              {field.unit ? ` ${field.unit}` : ""}
                            </option>
                          ))}
                        </select>
                      ) : field.type === "multiselect" && field.options ? (
                        <div className="flex flex-wrap gap-2">
                          {field.options.map((opt) => {
                            const currentArr = Array.isArray(val) ? val : [];
                            const selected = currentArr.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  const nextArr = selected
                                    ? currentArr.filter((i) => i !== opt)
                                    : [...currentArr, opt];
                                  setAttributes((prev) => ({
                                    ...prev,
                                    [field.key]: nextArr,
                                  }));
                                }}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                  selected
                                    ? "border-black bg-black text-white"
                                    : "border-gray-300 bg-white text-slate-700 hover:border-black"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : field.type === "boolean" ? (
                        <label className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-slate-800">
                          <input
                            id={`attr-input-${field.key}`}
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) =>
                              setAttributes((prev) => ({
                                ...prev,
                                [field.key]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
                          />
                          <span>Enabled / Yes</span>
                        </label>
                      ) : (
                        <input
                          id={`attr-input-${field.key}`}
                          type={field.type === "number" ? "number" : "text"}
                          min={field.min}
                          max={field.max}
                          placeholder={field.placeholder}
                          value={val === undefined ? "" : String(val)}
                          onChange={(e) =>
                            setAttributes((prev) => ({
                              ...prev,
                              [field.key]:
                                field.type === "number"
                                  ? e.target.value === ""
                                    ? ""
                                    : Number(e.target.value)
                                  : e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-slate-900 focus:border-black focus:outline-none"
                        />
                      )}

                      {errMsg && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errMsg}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Transaction Flow Pricing & Publish */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-slate-900">
                {fulfillmentType === "buy_now"
                  ? "Inventory SKUs & Variant Pricing"
                  : fulfillmentType === "contact_seller"
                    ? "Asking Price & Direct Deal Terms"
                    : "Service Rate & Time Slots"}
              </h2>

              {fulfillmentType === "buy_now" && (
                <div className="space-y-3">
                  {variants.map((variant, idx) => (
                    <div
                      key={variant.sku}
                      className="grid gap-3 rounded-2xl border border-gray-200 bg-slate-50 p-4 sm:grid-cols-5"
                    >
                      <input
                        aria-label={`Variant ${idx + 1} Color`}
                        type="text"
                        value={variant.color}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx] = { ...next[idx], color: e.target.value };
                          setVariants(next);
                        }}
                        placeholder="Color"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      />
                      <input
                        aria-label={`Variant ${idx + 1} Size or Capacity`}
                        type="text"
                        value={variant.size}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx] = { ...next[idx], size: e.target.value };
                          setVariants(next);
                        }}
                        placeholder="Size / Spec"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      />
                      <input
                        aria-label={`Variant ${idx + 1} Price (USD)`}
                        type="number"
                        min="1"
                        value={variant.price}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx] = {
                            ...next[idx],
                            price: Number(e.target.value) || 0,
                          };
                          setVariants(next);
                        }}
                        placeholder="Price"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      />
                      <input
                        aria-label={`Variant ${idx + 1} Stock`}
                        type="number"
                        min="0"
                        value={variant.stock}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx] = {
                            ...next[idx],
                            stock: Math.max(0, Number(e.target.value) || 0),
                          };
                          setVariants(next);
                        }}
                        placeholder="Stock"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        disabled={variants.length === 1}
                        onClick={() =>
                          setVariants((v) => v.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg border border-red-200 px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        {
                          sku: `SKU-${Date.now().toString().slice(-4)}-${prev.length + 1}`,
                          color: "Blue",
                          colorHex: "#1D4ED8",
                          size: "256GB",
                          price: prev[0]?.price || 150,
                          originalPrice: null,
                          stock: 4,
                          images: [{ url: resolvedImageUrl, altText: name || "Variant" }],
                        },
                      ])
                    }
                    className="rounded-xl border border-dashed border-gray-400 px-4 py-2 text-xs font-bold text-slate-700 hover:border-black"
                  >
                    + Add Variant SKU
                  </button>
                </div>
              )}

              {fulfillmentType === "contact_seller" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wizard-asking-price"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Asking Price (USD baseline)
                    </label>
                    <input
                      id="wizard-asking-price"
                      type="number"
                      min="1"
                      value={askingPrice}
                      onChange={(e) => setAskingPrice(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wizard-condition"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Condition
                    </label>
                    <select
                      id="wizard-condition"
                      value={condition}
                      onChange={(e) =>
                        setCondition(
                          e.target.value as ContactSellerListing["condition"],
                        )
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm"
                    >
                      {["Brand New", "Like New", "Good", "Fair"].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="wizard-contact-phone"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Contact Phone
                    </label>
                    <input
                      id="wizard-contact-phone"
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 self-end rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={isNegotiable}
                      onChange={(e) => setIsNegotiable(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
                    />
                    <span>Open to negotiable offers</span>
                  </label>
                </div>
              )}

              {fulfillmentType === "booking" && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="wizard-booking-rate"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Rate (USD)
                      </label>
                      <input
                        id="wizard-booking-rate"
                        type="number"
                        min="0"
                        value={bookingRate}
                        onChange={(e) => setBookingRate(e.target.value)}
                        className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="wizard-pricing-model"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Billing Model
                      </label>
                      <select
                        id="wizard-pricing-model"
                        value={pricingModel}
                        onChange={(e) =>
                          setPricingModel(
                            e.target.value as BookingListing["pricingModel"],
                          )
                        }
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm"
                      >
                        <option value="hourly">Hourly</option>
                        <option value="fixed">Fixed Flat Rate</option>
                        <option value="quote">Quote Required</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-slate-700">
                      Covered Service Sub-Cities
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {["Bole", "Kazanchis", "Yeka", "Kirkos", "Adama", "Bahir Dar"].map(
                        (area) => {
                          const selected = serviceAreas.includes(area);
                          return (
                            <button
                              key={area}
                              type="button"
                              onClick={() =>
                                setServiceAreas((prev) =>
                                  selected
                                    ? prev.filter((a) => a !== area)
                                    : [...prev, area],
                                )
                              }
                              className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                                selected
                                  ? "border-blue-700 bg-blue-700 text-white"
                                  : "border-gray-300 bg-white text-slate-700"
                              }`}
                            >
                              {area}
                            </button>
                          );
                        },
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="wizard-slots"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Availability Slots (comma-separated)
                    </label>
                    <input
                      id="wizard-slots"
                      type="text"
                      value={slotsText}
                      onChange={(e) => setSlotsText(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <span className="font-bold text-slate-900">
                  Category Take-Rate ({activeCategoryNode.name}):{" "}
                  {Math.round(resolveCommissionRate(activeCategoryNode.id) * 100)}%
                </span>{" "}
                applied on managed checkout & agreed-offer settlements. Drafts go to the Admin Moderation Queue.
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-700 hover:border-black disabled:opacity-40"
            >
              Previous Step
            </button>

            <div className="flex flex-wrap gap-3">
              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="rounded-xl bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800"
                >
                  Continue →
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handlePersistListing("draft")}
                    className="rounded-xl border border-gray-300 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-800 hover:border-black disabled:opacity-50"
                  >
                    Save Draft (Moderation Queue)
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handlePersistListing("published")}
                    className="rounded-xl bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    {isSaving ? "Saving..." : "Publish Listing"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Sticky Live Card & Specs Preview */}
      <aside aria-label="Live listing card preview" className="lg:col-span-4">
        <div className="sticky top-24 space-y-4 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              <HiOutlineSparkles className="h-4 w-4 text-rabbit-red" />
              Live Card Preview
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
              {fulfillmentType.replace("_", " ")}
            </span>
          </div>

          <ProductCard item={livePreviewListing} onQuickView={() => {}} />

          {schemaFields.length > 0 && (
            <div className="rounded-2xl border border-gray-100 bg-slate-50 p-3.5 text-xs">
              <p className="mb-2 font-bold uppercase tracking-wider text-slate-500">
                Schema Specs Preview
              </p>
              <div className="space-y-1">
                {schemaFields.map((field) => (
                  <div key={field.key} className="flex justify-between gap-2">
                    <span className="text-slate-500">{field.label}</span>
                    <span className="font-semibold text-slate-900">
                      {formatAttributeValue(field, attributes[field.key])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>

    <SellerUpgradeModal
      isOpen={upgradeModalOpen}
      sellerId={sellerId}
      storeName={sellerName}
      activeCount={activeListingCount}
      limit={activeListingLimit ?? FREE_PLAN_ACTIVE_LIMIT}
      hitCapReason={upgradeHitCap}
      onClose={() => setUpgradeModalOpen(false)}
      onSaveAsDraftInstead={() => void handlePersistListing("draft")}
      onUpgraded={() => void handlePersistListing("published", true)}
    />
    </>
  );
}

export default function ListingWizardPage() {
  useDocumentMeta({
    title: "Create Listing Wizard",
    description:
      "Schema-driven progressive listing wizard with live marketplace card preview.",
    noIndex: true,
  });

  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const sellerQuery = useMySellerProfileQuery(user?._id);
  const sellerSlugForQuota =
    sellerQuery.data?.slug || (user?.role === "admin" ? "rabbit-flagship" : undefined);
  const dashboardQuery = useSellerDashboardQuery(sellerSlugForQuota);
  const existingListingQuery = useListingByIdQuery(id, {
    includeDrafts: true,
    enabled: Boolean(id),
  });

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sign in required</h1>
        <p className="mt-2 text-sm text-slate-500">
          Please sign in and complete Become a Seller to publish listings.
        </p>
        <Link
          to="/become-seller"
          className="mt-5 inline-block rounded-full bg-black px-6 py-2.5 text-xs font-bold uppercase text-white"
        >
          Go to Seller Onboarding
        </Link>
      </div>
    );
  }

  const sellerProfile = sellerQuery.data;
  if (!sellerQuery.isPending && !sellerProfile && !user.role?.includes("admin")) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <HiOutlineCheckCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          Create your Seller Profile first
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Complete your store name, pickup city, and Telebirr/CBE payout setup
          before adding listings.
        </p>
        <Link
          to="/become-seller"
          className="mt-5 inline-block rounded-full bg-black px-6 py-2.5 text-xs font-bold uppercase text-white"
        >
          Become a Seller
        </Link>
      </div>
    );
  }

  const sellerId = sellerProfile?._id || "seller-rabbit";
  const sellerName = sellerProfile?.storeName || "Rabbit Flagship";

  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rabbit-red">
              Seller Studio
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-900">
              {id ? "Edit Marketplace Listing" : "Create New Listing"}
            </h1>
          </div>
          <Link
            to="/seller/dashboard"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-800 hover:border-black"
          >
            Back to Dashboard
          </Link>
        </div>

        {(sellerQuery.isPending || (id && existingListingQuery.isPending)) ? (
          <div className="h-96 animate-pulse rounded-3xl bg-white" />
        ) : (
          <WizardForm
            key={existingListingQuery.data?._id || "new"}
            sellerId={sellerId}
            sellerName={sellerName}
            sellerSlug={sellerProfile?.slug || "rabbit-flagship"}
            sellerVerified={
              sellerProfile?.verificationStatus === "verified" ||
              user.role === "admin"
            }
            sellerPlanTier={
              dashboardQuery.data?.planUsage?.planTier ||
              sellerProfile?.planTier ||
              (user.role === "admin" ? "pro" : "free")
            }
            activeListingCount={
              dashboardQuery.data?.planUsage?.activeListingCount ?? 0
            }
            activeListingLimit={
              dashboardQuery.data?.planUsage?.activeListingLimit !== undefined
                ? dashboardQuery.data.planUsage.activeListingLimit
                : user.role === "admin"
                  ? null
                  : FREE_PLAN_ACTIVE_LIMIT
            }
            initialListing={existingListingQuery.data || null}
          />
        )}
      </div>
    </div>
  );
}
