import type { Meta, StoryObj } from "@storybook/react-vite";
import ChatThreadPanel from "../components/Chat/ChatThreadPanel.tsx";
import EscrowTimelinePanel from "../components/Marketplace/EscrowTimelinePanel.tsx";
import { SEED_CHAT_THREADS } from "../data/chatSeeds.ts";
import { SEED_ORDERS } from "../mocks/handlers/ordersHandlers.ts";

function NegotiationShowcase() {
  return (
    <div className="h-[640px] w-full max-w-2xl overflow-hidden rounded-3xl border border-gray-200 shadow-lg">
      <ChatThreadPanel thread={SEED_CHAT_THREADS[0]} initialRole="seller" />
    </div>
  );
}

const meta: Meta<typeof NegotiationShowcase> = {
  title: "Marketplace/Phase5ChatEscrowTrust",
  component: NegotiationShowcase,
};

export default meta;
type Story = StoryObj<typeof NegotiationShowcase>;

export const SellerNegotiationThread: Story = {};

export const AgreedOfferReadyForCheckout: Story = {
  render: () => (
    <div className="h-[640px] w-full max-w-2xl overflow-hidden rounded-3xl border border-gray-200 shadow-lg">
      <ChatThreadPanel thread={SEED_CHAT_THREADS[1]} initialRole="buyer" />
    </div>
  ),
};

export const DisputedEscrowAdminResolution: Story = {
  render: () => (
    <div className="max-w-2xl p-4">
      <EscrowTimelinePanel
        isAdminView
        order={{
          ...SEED_ORDERS[1],
          escrow: {
            ...SEED_ORDERS[1].escrow!,
            status: "disputed",
            disputeReason: "Buyer reported minor scratch near camera ring.",
            timeline: [
              ...SEED_ORDERS[1].escrow!.timeline,
              {
                id: "esc-story-disp",
                timestamp: "2026-12-10T10:30:00.000Z",
                status: "disputed",
                actor: "Guest Shopper",
                note: "Dispute opened: Buyer reported minor scratch near camera ring.",
              },
            ],
          },
        }}
      />
    </div>
  ),
};
