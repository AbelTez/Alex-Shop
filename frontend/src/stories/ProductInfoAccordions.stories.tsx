import type { Meta, StoryObj } from "@storybook/react-vite";
import ProductInfoAccordions from "../components/Product/ProductInfoAccordions.jsx";
import { SEED_LISTINGS } from "../data/listings.ts";
import { getDefaultVariant } from "../utils/listingHelpers.ts";

const apparel = SEED_LISTINGS.find((l) => l._id === "prod-001")!;
const smartphone = SEED_LISTINGS.find((l) => l._id === "lst-phone-001")!;
const vehicle = SEED_LISTINGS.find((l) => l._id === "lst-car-001")!;
const plumber = SEED_LISTINGS.find((l) => l._id === "lst-plumb-001")!;

const meta: Meta<typeof ProductInfoAccordions> = {
  title: "Marketplace/SchemaSpecsAccordion",
  component: ProductInfoAccordions,
  decorators: [
    (Story) => (
      <div className="w-[460px]">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof ProductInfoAccordions>;

export const ApparelListing: Story = {
  args: {
    product: apparel,
    activeVariant: getDefaultVariant(apparel),
  },
};

export const SmartphoneListing: Story = {
  args: {
    product: smartphone,
    activeVariant: getDefaultVariant(smartphone),
  },
};

export const VehicleListing: Story = {
  args: {
    product: vehicle,
    activeVariant: null,
  },
};

export const PlumbingServiceListing: Story = {
  args: {
    product: plumber,
    activeVariant: null,
  },
};
