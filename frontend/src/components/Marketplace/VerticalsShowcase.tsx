import { HiArrowRight, HiOutlineCalendarDays, HiOutlineChatBubbleLeftRight, HiOutlineShoppingBag } from "react-icons/hi2";
import { Link } from "react-router-dom";

const VERTICAL_CARDS = [
  {
    flow: "buy_now",
    badge: "Buy Now · Cart & Escrow",
    title: "Apparel & Unlocked Smartphones",
    description:
      "Variant SKUs, live storage & size inventory, instant cart checkout, and verified store shipping.",
    cta: "Browse Phones & Apparel",
    to: "/collections/smartphones",
    secondaryTo: "/collections/fashion",
    secondaryLabel: "Shop Fashion",
    accentClass: "border-slate-200 bg-slate-900 text-white",
    pillClass: "bg-white/15 text-white",
    Icon: HiOutlineShoppingBag,
  },
  {
    flow: "contact_seller",
    badge: "Direct Deal · Negotiable",
    title: "Vehicles & High-Value Classifieds",
    description:
      "Verified specs tables, mileage & transmission filters, phone reveal, and negotiable offers.",
    cta: "Explore Cars in Ethiopia",
    to: "/collections/cars",
    accentClass: "border-emerald-200 bg-emerald-950 text-white",
    pillClass: "bg-emerald-500/20 text-emerald-200",
    Icon: HiOutlineChatBubbleLeftRight,
  },
  {
    flow: "booking",
    badge: "Bookable Local Services",
    title: "Plumbing & Certified Trades",
    description:
      "Filter by emergency dispatch & Addis sub-cities, compare rates, and lock an arrival slot.",
    cta: "Book a Plumber",
    to: "/collections/plumbing",
    accentClass: "border-blue-200 bg-blue-950 text-white",
    pillClass: "bg-blue-500/20 text-blue-200",
    Icon: HiOutlineCalendarDays,
  },
];

/**
 * Home section introducing the three marketplace transaction verticals cleanly.
 */
export default function VerticalsShowcase() {
  return (
    <section
      aria-labelledby="marketplace-verticals-heading"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-rabbit-red">
            Three-Sided Marketplace
          </p>
          <h2
            id="marketplace-verticals-heading"
            className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl"
          >
            Shop Goods, Negotiate Deals, or Book Local Pros
          </h2>
        </div>
        <Link
          to="/collections/all"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 underline underline-offset-4 hover:text-rabbit-red"
        >
          Browse entire marketplace
          <HiArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {VERTICAL_CARDS.map((card) => {
          const Icon = card.Icon;
          return (
            <div
              key={card.flow}
              className={`flex flex-col justify-between rounded-3xl border p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${card.accentClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${card.pillClass}`}
                  >
                    {card.badge}
                  </span>
                  <Icon className="h-6 w-6 opacity-80" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-xl font-bold tracking-tight">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed opacity-85">
                  {card.description}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to={card.to}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-900 transition hover:bg-slate-100"
                >
                  {card.cta}
                  <HiArrowRight className="h-3.5 w-3.5" />
                </Link>
                {card.secondaryTo && (
                  <Link
                    to={card.secondaryTo}
                    className="text-xs font-semibold text-white/90 underline underline-offset-4 hover:text-white"
                  >
                    {card.secondaryLabel}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
