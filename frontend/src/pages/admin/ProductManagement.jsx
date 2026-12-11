import { useMemo, useRef, useState } from "react";
import { FiDownload, FiEdit2, FiPlus, FiTrash2, FiUpload } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useProducts } from "../../context/productContext";
import { useModalBehavior } from "../../hooks/useModalBehavior";
import { exportProductsToCsv, parseProductsCsv } from "../../utils/adminHelpers";
import {
  getProductDisplayImages,
  getProductPriceRange,
  getProductTotalStock,
  getVariants,
} from "../../utils/productHelpers";

function DeleteConfirmModal({ product, onConfirm, onCancel, isDeleting }) {
  const dialogRef = useModalBehavior({
    isOpen: Boolean(product),
    onClose: onCancel,
  });

  if (!product) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-product-title"
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 id="delete-product-title" className="text-lg font-bold text-gray-900">
          Delete Product?
        </h3>
        <p className="mt-2 text-sm text-gray-600">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-gray-900">{product.name}</span>?
          This action cannot be undone.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-black"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProductManagement() {
  const { products, isLoading, updateProduct, deleteProduct, createProduct } =
    useProducts();
  const fileInputRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((product) => {
      if (statusFilter !== "all" && product.status !== statusFilter) {
        return false;
      }
      if (q) {
        const skuMatch = getVariants(product).some((v) =>
          v.sku.toLowerCase().includes(q),
        );
        const textMatch =
          product.name.toLowerCase().includes(q) ||
          product.brand.toLowerCase().includes(q) ||
          product.category.toLowerCase().includes(q);
        if (!skuMatch && !textMatch) return false;
      }
      return true;
    });
  }, [products, searchTerm, statusFilter]);

  const handleToggleStatus = async (product) => {
    const nextStatus = product.status === "published" ? "draft" : "published";
    try {
      await updateProduct(product._id, { status: nextStatus });
      toast.success(
        `${product.name} set to ${nextStatus === "published" ? "Published" : "Draft"}.`,
      );
    } catch (err) {
      toast.error(err?.message || "Could not update product status.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteProduct(deleteTarget._id);
      toast.success(`${deleteTarget.name} deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err?.message || "Could not delete product.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportProductsToCsv(products);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rabbit-catalog.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported catalog CSV.");
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const { products: parsedProducts, errors } = parseProductsCsv(text);

      if (errors.length > 0) {
        toast.error(errors[0]);
      }
      if (parsedProducts.length === 0) return;

      let createdCount = 0;
      let updatedCount = 0;
      const failures = [];

      for (const payload of parsedProducts) {
        const { productId, ...fields } = payload;
        const existing = productId
          ? products.find((item) => item._id === productId)
          : null;

        try {
          if (existing) {
            await updateProduct(existing._id, fields);
            updatedCount += 1;
          } else {
            await createProduct(fields);
            createdCount += 1;
          }
        } catch (rowErr) {
          failures.push(`${payload.name}: ${rowErr?.message || "failed"}`);
        }
      }

      const summary = [
        updatedCount > 0 ? `${updatedCount} updated` : "",
        createdCount > 0 ? `${createdCount} created` : "",
        failures.length > 0 ? `${failures.length} failed` : "",
      ]
        .filter(Boolean)
        .join(", ");

      if (failures.length > 0) {
        toast.error(`CSV import: ${summary}. ${failures[0]}`);
      } else {
        toast.success(`CSV import: ${summary || "no changes"}.`);
      }
    } catch (err) {
      toast.error(err?.message || "CSV import failed.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage SKUs, pricing, publishing visibility, and CSV catalog sync.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportCsv}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-800 transition hover:border-black"
          >
            <FiUpload className="h-3.5 w-3.5" />
            Import CSV
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-800 transition hover:border-black"
          >
            <FiDownload className="h-3.5 w-3.5" />
            Export CSV
          </button>

          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-gray-800"
          >
            <FiPlus className="h-4 w-4" />
            Add Product
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by product name, brand, or SKU..."
          aria-label="Search admin products"
          className="w-full rounded-xl border border-gray-300 px-4 py-2 text-sm focus:border-black focus:outline-none sm:w-72"
        />

        <div className="flex gap-2">
          {["all", "published", "draft"].map((status) => (
            <button
              type="button"
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === status
                  ? "border-black bg-black text-white"
                  : "border-gray-200 text-gray-600 hover:border-black"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading catalog...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-sm text-gray-500">
            No products match your search criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3.5">Product</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Variants</th>
                  <th className="px-5 py-3.5">Total Stock</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.map((product) => {
                  const cover = getProductDisplayImages(product)[0];
                  const { minPrice, maxPrice } = getProductPriceRange(product);
                  const totalStock = getProductTotalStock(product);
                  const variantCount = getVariants(product).length;

                  return (
                    <tr key={product._id} className="hover:bg-gray-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            loading="lazy"
                            decoding="async"
                            src={cover.url}
                            alt={cover.altText || product.name}
                            className="h-12 w-10 rounded-lg object-cover"
                          />
                          <div>
                            <p className="font-semibold text-gray-900">
                              {product.name}
                            </p>
                            <p className="text-xs text-gray-400">
                              {product.brand} · {product.gender}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-gray-600">
                        {product.category}
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-gray-900">
                        {minPrice === maxPrice
                          ? `$${minPrice.toFixed(2)}`
                          : `$${minPrice.toFixed(2)} – $${maxPrice.toFixed(2)}`}
                      </td>

                      <td className="px-5 py-3.5 text-gray-600">
                        {variantCount} SKUs
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            totalStock === 0
                              ? "bg-red-50 text-red-700"
                              : totalStock <= 10
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {totalStock}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(product)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                            product.status === "published"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          {product.status}
                        </button>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/products/${product._id}/edit`}
                            aria-label={`Edit ${product.name}`}
                            className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:border-black hover:text-black"
                          >
                            <FiEdit2 className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => setDeleteTarget(product)}
                            className="rounded-lg border border-gray-200 p-2 text-red-500 transition hover:border-red-300 hover:bg-red-50"
                          >
                            <FiTrash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DeleteConfirmModal
        product={deleteTarget}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        isDeleting={isDeleting}
      />
    </div>
  );
}
