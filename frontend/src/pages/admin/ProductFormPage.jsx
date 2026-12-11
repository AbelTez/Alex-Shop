import { useEffect, useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import * as productsApi from "../../api/productsApi";
import { useProducts } from "../../context/productContext";

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&q=80";

function createBlankVariant(index = 1) {
  return {
    sku: `SKU-${Date.now().toString().slice(-4)}-${index}`,
    color: "Black",
    colorHex: "#111827",
    size: "M",
    price: 75,
    originalPrice: "",
    stock: 10,
    imageUrl: DEFAULT_IMAGE,
  };
}

function ProductFormInner({ initialProduct, isEdit }) {
  const navigate = useNavigate();
  const { createProduct, updateProduct } = useProducts();

  const [formData, setFormData] = useState(() => ({
    name: initialProduct?.name || "",
    brand: initialProduct?.brand || "",
    category: initialProduct?.category || "Top Wear",
    gender: initialProduct?.gender || "Unisex",
    material: initialProduct?.material || "Cotton",
    fit: initialProduct?.fit || "Regular Fit",
    modelInfo: initialProduct?.modelInfo || "",
    status: initialProduct?.status || "draft",
    isNewArrival: initialProduct?.isNewArrival ?? true,
    isBestSeller: initialProduct?.isBestSeller ?? false,
    description: initialProduct?.description || "",
    careText: Array.isArray(initialProduct?.careInstructions)
      ? initialProduct.careInstructions.join("\n")
      : "",
  }));

  const [variants, setVariants] = useState(() =>
    Array.isArray(initialProduct?.variants) &&
    initialProduct.variants.length > 0
      ? initialProduct.variants.map((v) => ({
          sku: v.sku,
          color: v.color,
          colorHex: v.colorHex || "#111827",
          size: v.size,
          price: v.price,
          originalPrice: v.originalPrice ?? "",
          stock: v.stock,
          imageUrl: v.images?.[0]?.url || DEFAULT_IMAGE,
        }))
      : [createBlankVariant(1)],
  );

  const [isSaving, setIsSaving] = useState(false);

  const handleVariantChange = (index, field, value) => {
    setVariants((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)),
    );
  };

  const handleAddVariant = () => {
    setVariants((prev) => [...prev, createBlankVariant(prev.length + 1)]);
  };

  const handleRemoveVariant = (index) => {
    if (variants.length <= 1) {
      toast.error("At least one product variant is required.");
      return;
    }
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.name.trim() || !formData.brand.trim()) {
      toast.error("Product name and brand are required.");
      return;
    }

    const seenSkus = new Set();
    const formattedVariants = [];

    for (const v of variants) {
      const sku = String(v.sku || "").trim().toUpperCase();
      const price = Number(v.price);
      const stock = Math.max(0, Number(v.stock) || 0);

      if (!sku || !v.color.trim() || !v.size.trim()) {
        toast.error("Every variant must have a SKU, color, and size.");
        return;
      }
      if (seenSkus.has(sku)) {
        toast.error(`Duplicate SKU "${sku}" found. SKUs must be unique.`);
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        toast.error(`Variant ${sku} must have a positive price.`);
        return;
      }

      seenSkus.add(sku);
      formattedVariants.push({
        sku,
        color: v.color.trim(),
        colorHex: v.colorHex || v.color.trim().toLowerCase(),
        size: v.size.trim(),
        price,
        originalPrice: v.originalPrice ? Number(v.originalPrice) : null,
        stock,
        images: [
          {
            url: v.imageUrl?.trim() || DEFAULT_IMAGE,
            altText: `${formData.name.trim()} in ${v.color.trim()}`,
          },
        ],
      });
    }

    const payload = {
      name: formData.name.trim(),
      brand: formData.brand.trim(),
      category: formData.category.trim(),
      gender: formData.gender,
      material: formData.material.trim(),
      fit: formData.fit.trim(),
      modelInfo: formData.modelInfo.trim(),
      status: formData.status,
      isNewArrival: Boolean(formData.isNewArrival),
      isBestSeller: Boolean(formData.isBestSeller),
      description: formData.description.trim(),
      careInstructions: formData.careText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      variants: formattedVariants,
    };

    setIsSaving(true);
    try {
      if (isEdit) {
        await updateProduct(initialProduct._id, payload);
        toast.success(`${payload.name} updated!`);
      } else {
        await createProduct(payload);
        toast.success(`${payload.name} created (${payload.status})!`);
      }
      navigate("/admin/products");
    } catch (err) {
      toast.error(err?.message || "Could not save product.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900">
            {isEdit ? `Edit: ${initialProduct.name}` : "Create New Product"}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            New products default to Draft so you can verify variants before
            publishing.
          </p>
        </div>
        <Link
          to="/admin/products"
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:border-black"
        >
          Cancel
        </Link>
      </div>

      {/* General Info */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-gray-900">
          Product Details
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Product Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Brand
            </label>
            <input
              type="text"
              required
              value={formData.brand}
              onChange={(e) =>
                setFormData({ ...formData, brand: e.target.value })
              }
              placeholder="e.g. Urban Threads"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Category
            </label>
            <input
              type="text"
              required
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value })
              }
              placeholder="Top Wear, Bottom Wear, Accessories"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Gender
            </label>
            <select
              value={formData.gender}
              onChange={(e) =>
                setFormData({ ...formData, gender: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            >
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Unisex">Unisex</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Material
            </label>
            <input
              type="text"
              required
              value={formData.material}
              onChange={(e) =>
                setFormData({ ...formData, material: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Visibility Status
            </label>
            <select
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            >
              <option value="draft">Draft (Hidden from Storefront)</option>
              <option value="published">Published (Live in Storefront)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Description
            </label>
            <textarea
              rows={3}
              required
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Fit Profile
            </label>
            <input
              type="text"
              value={formData.fit}
              onChange={(e) =>
                setFormData({ ...formData, fit: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Model Info
            </label>
            <input
              type="text"
              value={formData.modelInfo}
              onChange={(e) =>
                setFormData({ ...formData, modelInfo: e.target.value })
              }
              placeholder='Model is 6&apos;0" and wears size M'
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-gray-700">
              Care Instructions (One per line)
            </label>
            <textarea
              rows={2}
              value={formData.careText}
              onChange={(e) =>
                setFormData({ ...formData, careText: e.target.value })
              }
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-1 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={formData.isNewArrival}
                onChange={(e) =>
                  setFormData({ ...formData, isNewArrival: e.target.checked })
                }
                className="h-4 w-4 rounded accent-black"
              />
              Mark as New Arrival
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={formData.isBestSeller}
                onChange={(e) =>
                  setFormData({ ...formData, isBestSeller: e.target.checked })
                }
                className="h-4 w-4 rounded accent-black"
              />
              Mark as Best Seller
            </label>
          </div>
        </div>
      </section>

      {/* Variant Matrix Editor */}
      <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Sellable Variants ({variants.length})
            </h2>
            <p className="text-xs text-gray-500">
              Each SKU tracks its own color, size, price, stock, and gallery
              image.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddVariant}
            className="inline-flex items-center gap-1 rounded-xl border border-black px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-black hover:text-white"
          >
            <FiPlus className="h-3.5 w-3.5" />
            Add Variant
          </button>
        </div>

        <div className="space-y-4">
          {variants.map((variant, index) => (
            <div
              key={`variant-row-${index}`}
              className="grid gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-4 lg:grid-cols-8"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  SKU
                </label>
                <input
                  type="text"
                  required
                  value={variant.sku}
                  onChange={(e) =>
                    handleVariantChange(index, "sku", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 font-mono text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Color
                </label>
                <input
                  type="text"
                  required
                  value={variant.color}
                  onChange={(e) =>
                    handleVariantChange(index, "color", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Hex
                </label>
                <input
                  type="color"
                  value={variant.colorHex}
                  onChange={(e) =>
                    handleVariantChange(index, "colorHex", e.target.value)
                  }
                  className="h-9 w-full cursor-pointer rounded-lg border border-gray-300 bg-white p-1"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Size
                </label>
                <input
                  type="text"
                  required
                  value={variant.size}
                  onChange={(e) =>
                    handleVariantChange(index, "size", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Price ($)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={variant.price}
                  onChange={(e) =>
                    handleVariantChange(index, "price", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Stock
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={variant.stock}
                  onChange={(e) =>
                    handleVariantChange(index, "stock", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div className="flex items-end justify-between gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                    Compare $
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.originalPrice}
                    onChange={(e) =>
                      handleVariantChange(index, "originalPrice", e.target.value)
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-2 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveVariant(index)}
                  aria-label={`Remove variant ${variant.sku}`}
                  className="rounded-lg border border-gray-200 bg-white p-2 text-red-500 hover:bg-red-50"
                >
                  <FiTrash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="sm:col-span-4 lg:col-span-8">
                <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                  Variant Image URL
                </label>
                <input
                  type="url"
                  value={variant.imageUrl}
                  onChange={(e) =>
                    handleVariantChange(index, "imageUrl", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs focus:border-black focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link
          to="/admin/products"
          className="rounded-xl border border-gray-300 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-700 hover:border-black"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-black px-7 py-3 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
        >
          {isSaving
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : "Create Product"}
        </button>
      </div>
    </form>
  );
}

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [editState, setEditState] = useState({
    product: null,
    loadedId: "",
    error: null,
  });

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    const controller = new AbortController();

    productsApi
      .getProductById(id, { includeDrafts: true, delayMs: 80, signal: controller.signal })
      .then((product) => {
        if (!active) return;
        setEditState({ product, loadedId: id, error: null });
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setEditState({
          product: null,
          loadedId: id,
          error: err?.message || "Product not found",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, isEdit]);

  if (isEdit && editState.loadedId !== id) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl bg-white p-10 text-center text-sm text-gray-500">
        Loading product...
      </div>
    );
  }

  if (isEdit && !editState.product) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-10 text-center">
        <h2 className="text-xl font-bold text-gray-900">Product not found</h2>
        <p className="mt-2 text-sm text-gray-500">{editState.error}</p>
        <Link
          to="/admin/products"
          className="mt-4 inline-block rounded-xl bg-black px-5 py-2 text-xs font-semibold text-white"
        >
          Back to Products
        </Link>
      </div>
    );
  }

  return (
    <ProductFormInner
      key={isEdit ? editState.product._id : "new-product"}
      initialProduct={isEdit ? editState.product : null}
      isEdit={isEdit}
    />
  );
}
