import type { Meta, StoryObj } from "@storybook/react-vite";
import MarketplaceBar from "../components/Layout/MarketplaceBar.tsx";
import ListingSpecsTable from "../components/Marketplace/ListingSpecsTable.tsx";
import ListingTrustPanel from "../components/Marketplace/ListingTrustPanel.tsx";
import StickyMobileActionBar from "../components/Marketplace/StickyMobileActionBar.tsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { getDefaultVariant } from "../utils/listingHelpers.ts";

const phone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
const car = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
const plumber = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

function TrustPanelsShowcase() {
  return (
    <div className="grid max-w-5xl gap-6 p-6 md:grid-cols-3">
      <div>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Buy Now (Smartphone)
        </h2>
        <ListingTrustPanel listing={phone} />
      </div>
      <div>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Direct Deal (Vehicle)
        </h2>
        <ListingTrustPanel listing={car} />
      </div>
      <div>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Bookable Service (Plumbing)
        </h2>
        <ListingTrustPanel listing={plumber} />
      </div>
    </div>
  );
}

const meta: Meta<typeof TrustPanelsShowcase> = {
  title: "Marketplace/VerticalPrimitives",
  component: TrustPanelsShowcase,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof TrustPanelsShowcase>;

export const TrustPanelsAcrossFlows: Story = {};

export const TopMarketplaceBar: StoryObj<typeof MarketplaceBar> = {
  render: () => <MarketplaceBar />,
};

export const SchemaSpecsComparison: Story = {
  render: () => (
    <div className="mx-auto grid max-w-4xl gap-6 p-6">
      <ListingSpecsTable listing={phone} activeVariant={getDefaultVariant(phone)} />
      <ListingSpecsTable listing={car} />
      <ListingSpecsTable listing={plumber} />
    </div>
  ),
};

export const MobileActionBarPreview: Story = {
  render: () => (
    <div className="p-6">
      <p className="mb-4 text-xs text-slate-500">
        Shown on narrow (&lt;768px) viewports in production. Preview container:
      </p>
      <div className="relative h-24 w-96 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
        <StickyMobileActionBar
          priceLabel="ETB 138,600"
          secondaryLabel="In stock (14 available)"
          primaryLabel="Add to Cart"
          onPrimaryAction={() => {}}
        />
      </div>
    </div>
  ),
};
