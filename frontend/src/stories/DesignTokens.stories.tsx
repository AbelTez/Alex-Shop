import type { Meta, StoryObj } from "@storybook/react-vite";

const COLOR_TOKENS = [
  { name: "Brand Primary (Rabbit Red)", varName: "--color-brand-primary", hex: "#ea2e0e" },
  { name: "Brand Ink", varName: "--color-brand-ink", hex: "#0f172a" },
  { name: "Flow · Buy Now", varName: "--color-flow-buy-now", hex: "#0f172a" },
  { name: "Flow · Contact Seller", varName: "--color-flow-contact", hex: "#047857" },
  { name: "Flow · Booking", varName: "--color-flow-booking", hex: "#1d4ed8" },
  { name: "Status · Success", varName: "--color-status-success", hex: "#15803d" },
  { name: "Status · Warning", varName: "--color-status-warning", hex: "#b45309" },
  { name: "Status · Danger", varName: "--color-status-danger", hex: "#b91c1c" },
];

const SPACE_TOKENS = [
  { label: "--space-1", size: "4px" },
  { label: "--space-2", size: "8px" },
  { label: "--space-3", size: "12px" },
  { label: "--space-4", size: "16px" },
  { label: "--space-6", size: "24px" },
  { label: "--space-8", size: "32px" },
  { label: "--space-12", size: "48px" },
  { label: "--space-16", size: "64px" },
];

const RADIUS_TOKENS = [
  { label: "--radius-sm (4px)", varName: "var(--radius-sm)" },
  { label: "--radius-md (8px)", varName: "var(--radius-md)" },
  { label: "--radius-lg (12px)", varName: "var(--radius-lg)" },
  { label: "--radius-xl (16px)", varName: "var(--radius-xl)" },
  { label: "--radius-full", varName: "var(--radius-full)" },
];

function DesignTokensShowcase() {
  return (
    <div className="max-w-4xl space-y-10 bg-white p-8 text-slate-900">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Foundation Design System
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">
          Rabbit Marketplace Design Tokens
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Color, spacing, typography, radius, elevation, and motion variables
          defined in <code className="font-mono">src/styles/tokens.css</code>.
        </p>
      </header>

      <section aria-labelledby="tokens-colors">
        <h2 id="tokens-colors" className="mb-4 text-lg font-bold">
          Colors & Flow Semantics
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLOR_TOKENS.map((token) => (
            <div
              key={token.varName}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div
                className="h-16 w-full"
                style={{ backgroundColor: `var(${token.varName})` }}
              />
              <div className="p-3">
                <p className="text-xs font-semibold text-slate-900">{token.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {token.varName} · {token.hex}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="tokens-space">
        <h2 id="tokens-space" className="mb-4 text-lg font-bold">
          Spacing Scale
        </h2>
        <div className="space-y-2">
          {SPACE_TOKENS.map((space) => (
            <div key={space.label} className="flex items-center gap-4 text-xs">
              <span className="w-28 font-mono text-slate-600">{space.label}</span>
              <div
                className="h-4 rounded-xs bg-slate-900"
                style={{ width: `var(${space.label})` }}
              />
              <span className="text-slate-500">{space.size}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="tokens-radius">
        <h2 id="tokens-radius" className="mb-4 text-lg font-bold">
          Border Radii
        </h2>
        <div className="flex flex-wrap gap-4">
          {RADIUS_TOKENS.map((r) => (
            <div
              key={r.label}
              className="flex h-20 w-36 items-center justify-center border border-slate-300 bg-slate-50 p-2 text-center font-mono text-[11px] text-slate-700"
              style={{ borderRadius: r.varName }}
            >
              {r.label}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const meta: Meta<typeof DesignTokensShowcase> = {
  title: "Foundation/Design Tokens",
  component: DesignTokensShowcase,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof DesignTokensShowcase>;

export const AllTokens: Story = {};
