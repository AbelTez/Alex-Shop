import type { Meta, StoryObj } from "@storybook/react-vite";
import CheckoutSummary from "../components/Cart/CheckoutSummary.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { SEED_SELLERS } from "../data/sellers.ts";
import type { BuyNowListing } from "../types/listing.ts";
import { calculateCheckoutSummary } from "../utils/checkoutHelpers.ts";

const apparel = SEED_LISTINGS.find((l) => l._id === "prod-004") as BuyNowListing;
const phone = SEED_LISTINGS.find(
  (l) => l._id === "lst-phone-001",
) as BuyNowListing;

const multiVendorItems = [
  {
    sku: apparel.variants[0].sku,
    productId: apparel._id,
    slug: apparel.slug,
    name: apparel.name,
    brand: apparel.brand || "",
    sellerId: apparel.sellerId,
    sellerName: apparel.seller?.storeName,
    sellerSlug: apparel.seller?.slug,
    categoryId: apparel.categoryId,
    color: apparel.variants[0].color,
    size: apparel.variants[0].size,
    price: apparel.variants[0].price,
    originalPrice: null,
    maxStock: 5,
    image: apparel.variants[0].images[0].url,
    quantity: 1,
    isUnavailable: false,
    unavailableReason: "",
  },
  {
    sku: phone.variants[0].sku,
    productId: phone._id,
    slug: phone.slug,
    name: phone.name,
    brand: phone.brand || "",
    sellerId: phone.sellerId,
    sellerName: phone.seller?.storeName,
    sellerSlug: phone.seller?.slug,
    categoryId: phone.categoryId,
    color: phone.variants[0].color,
    size: phone.variants[0].size,
    price: phone.variants[0].price,
    originalPrice: null,
    maxStock: 5,
    image: phone.variants[0].images[0].url,
    quantity: 1,
    isUnavailable: false,
    unavailableReason: "",
  },
];

const splitSummary = calculateCheckoutSummary({
  items: multiVendorItems,
  shippingMethodId: "standard",
  country: "Ethiopia",
});

function SellerVerificationBadgesShowcase() {
  return (
    <div className="grid max-w-4xl gap-4 p-6 sm:grid-cols-3">
      {SEED_SELLERS.slice(0, 3).map((seller) => (
        <div
          key={seller._id}
          className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
        >
          <p className="font-bold text-slate-900">{seller.storeName}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {seller.accountType} · {seller.payoutMethod.type.toUpperCase()}
          </p>
          <span className="mt-3 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold capitalize text-emerald-800">
            {seller.verificationStatus.replace("_", " ")}
          </span>
        </div>
      ))}
    </div>
  );
}

const meta: Meta<typeof SellerVerificationBadgesShowcase> = {
  title: "Marketplace/Phase3Seller",
  component: SellerVerificationBadgesShowcase,
};

export default meta;
type Story = StoryObj<typeof SellerVerificationBadgesShowcase>;

export const SellerVerificationProfiles: Story = {};

export const MultiVendorCheckoutSplit: StoryObj<typeof CheckoutSummary> = {
  render: () => (
    <div className="w-[420px]">
      <CheckoutSummary summary={splitSummary} country="Ethiopia" />
    </div>
  ),
};
