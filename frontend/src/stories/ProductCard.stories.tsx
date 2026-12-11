import type { Meta, StoryObj } from "@storybook/react-vite";
import ProductCard from "../components/Product/ProductCard.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import type { BuyNowListing } from "../types/listing.ts";

const apparelListing = SEED_LISTINGS.find((l) => l._id === "prod-001")!;
const smartphoneListing = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
const carListing = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
const bookingListing = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

const soldOutApparel: BuyNowListing = {
  ...(apparelListing as BuyNowListing),
  _id: "prod-sold-out-demo",
  name: "Archive Waxed Field Jacket (Sold Out)",
  variants: (apparelListing as BuyNowListing).variants.map((v) => ({
    ...v,
    stock: 0,
  })),
};

const meta: Meta<typeof ProductCard> = {
  title: "Marketplace/ListingCard",
  component: ProductCard,
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
  args: {
    onQuickView: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof ProductCard>;

export const BuyNowApparel: Story = {
  args: { item: apparelListing },
};

export const BuyNowSmartphone: Story = {
  args: { item: smartphoneListing },
};

export const ContactSellerVehicle: Story = {
  args: { item: carListing },
};

export const BookingService: Story = {
  args: { item: bookingListing },
};

export const SoldOutApparel: Story = {
  args: { item: soldOutApparel },
};
