import type { Meta, StoryObj } from "@storybook/react-vite";
import FilterSideBar from "../components/Product/FilterSideBar.jsx";

const SAMPLE_FACETS = {
  category: {
    "Top Wear": 7,
    "Bottom Wear": 4,
    Accessories: 2,
    Smartphones: 1,
  },
  gender: { Men: 9, Women: 9 },
  color: { Black: 10, Blue: 4, White: 4, Green: 3, Pink: 2, Red: 2, Purple: 0 },
  size: { S: 11, M: 12, L: 12, XL: 6, XXL: 1 },
  brand: {
    "Urban Threads": 1,
    "Elegant Edge": 2,
    "Denim Co": 1,
    Samsung: 1,
  },
  material: { Cotton: 6, Wool: 3, Polyester: 5 },
};

const meta: Meta<typeof FilterSideBar> = {
  title: "Marketplace/FilterSideBar",
  component: FilterSideBar,
  decorators: [
    (Story) => (
      <div className="w-72 bg-white p-4">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof FilterSideBar>;

export const WithDisjunctiveFacets: Story = {
  args: {
    facets: SAMPLE_FACETS,
  },
};
