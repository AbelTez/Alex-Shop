import type { Meta, StoryObj } from "@storybook/react-vite";
import ProductCard from "../components/Product/ProductCard.jsx";
import BoostListingModal from "../components/Seller/BoostListingModal.tsx";
import SellerUpgradeModal from "../components/Seller/SellerUpgradeModal.tsx";
import { SEED_LISTINGS } from "../data/listings.ts";

const phone = {
  ...SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!,
  activeBoost: {
    boostId: "bst-story-1",
    tier: "vip_spotlight" as const,
    label: "Promoted · VIP",
    startsAt: "2026-12-01T00:00:00.000Z",
    expiresAt: "2027-12-31T23:59:59.000Z",
  },
};

const organicJacket = SEED_LISTINGS.find((l) => l._id === "prod-002")!;

function PromotedVsOrganicShowcase() {
  return (
    <div className="grid max-w-3xl gap-6 p-6 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-800">
          Promoted Slot (Restrained Accent)
        </p>
        <ProductCard item={phone} isPromotedSlot onQuickView={() => {}} />
      </div>
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Organic Result
        </p>
        <ProductCard item={organicJacket} onQuickView={() => {}} />
      </div>
    </div>
  );
}

const meta: Meta<typeof PromotedVsOrganicShowcase> = {
  title: "Marketplace/Phase4Monetization",
  component: PromotedVsOrganicShowcase,
};

export default meta;
type Story = StoryObj<typeof PromotedVsOrganicShowcase>;

export const PromotedAndOrganicCards: Story = {};

export const BoostPurchaseDialog: Story = {
  render: () => (
    <div className="min-h-[640px]">
      <BoostListingModal
        listing={organicJacket}
        sellerPlanTier="pro"
        isOpen
        onClose={() => {}}
      />
    </div>
  ),
};

export const FreeTierPaywallPrompt: Story = {
  render: () => (
    <div className="min-h-[640px]">
      <SellerUpgradeModal
        isOpen
        sellerId="seller-techpulse"
        storeName="Bole Tech Hub"
        activeCount={5}
        limit={5}
        hitCapReason
        onClose={() => {}}
        onSaveAsDraftInstead={() => {}}
      />
    </div>
  ),
};
