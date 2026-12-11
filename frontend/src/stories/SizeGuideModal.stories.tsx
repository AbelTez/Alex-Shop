import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import SizeGuideModal from "../components/Product/SizeGuideModal.jsx";

function InteractiveSizeGuide({
  category = "Top Wear",
  fit = "Regular Fit",
  modelInfo = 'Model is 6\'1" (185 cm) and wears size M',
}: {
  category?: string;
  fit?: string;
  modelInfo?: string;
}) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="p-6">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white"
      >
        Open Size Guide
      </button>
      <SizeGuideModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        category={category}
        fit={fit}
        modelInfo={modelInfo}
      />
    </div>
  );
}

const meta: Meta<typeof InteractiveSizeGuide> = {
  title: "Marketplace/SizeGuideModal",
  component: InteractiveSizeGuide,
};

export default meta;
type Story = StoryObj<typeof InteractiveSizeGuide>;

export const ApparelChart: Story = {};

export const AccessoriesSizing: Story = {
  args: {
    category: "Accessories",
    fit: "One Size Adjustable",
    modelInfo: "Strap adjusts 52-62 cm",
  },
};
