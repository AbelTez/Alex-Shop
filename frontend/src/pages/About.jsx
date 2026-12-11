import { Link } from "react-router-dom";
import StaticPageLayout, {
  StaticSection,
} from "../components/Common/StaticPageLayout";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const VALUES = [
  {
    title: "Considered materials",
    body: "Every style lists its fabric composition and care instructions on the product page, because knowing what you're buying shouldn't require an email.",
  },
  {
    title: "Honest sizing",
    body: "Each product shows the model's height and the size they're wearing, plus a size guide measured garment-flat rather than on-body.",
  },
  {
    title: "Stock you can trust",
    body: "Inventory is tracked per colour and size, so a size shown as available genuinely is — and sold-out combinations say so before you add them.",
  },
];

export default function About() {
  useDocumentMeta({
    title: "About Us",
    description:
      "Rabbit Store builds modern wardrobe essentials in considered fabrics, with honest sizing and per-variant stock accuracy.",
  });

  return (
    <StaticPageLayout
      title="About Us"
      intro="Rabbit Store is a small ready-to-wear label making the pieces people reach for first — built to last past a single season and priced without the usual markup theatre."
    >
      <StaticSection id="story" heading="Our story">
        <p>
          We started in 2021 with a single complaint: buying clothes online
          meant guessing. Guessing the fabric, guessing the fit, guessing
          whether the size listed as available would actually ship.
        </p>
        <p>
          So we built the store we wanted to shop in. Full fabric
          composition on every page. Model height and size worn on every
          photograph. Stock counted per colour and size rather than per style.
          Nothing revolutionary — just the information you need, where you need
          it.
        </p>
      </StaticSection>

      <StaticSection id="values" heading="How we work">
        <div className="grid gap-5 sm:grid-cols-3">
          {VALUES.map((value) => (
            <div
              key={value.title}
              className="rounded-2xl border border-gray-100 bg-gray-50/60 p-5"
            >
              <h3 className="text-sm font-bold text-gray-900">{value.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-gray-600">
                {value.body}
              </p>
            </div>
          ))}
        </div>
      </StaticSection>

      <StaticSection id="features" heading="What you get when you shop with us">
        <ul className="list-inside list-disc space-y-2">
          <li>Free standard shipping on orders over $100.</li>
          <li>30-day returns on unworn items with tags attached.</li>
          <li>
            Restock alerts — tell us the colour and size you want and we&apos;ll
            email you when it&apos;s back.
          </li>
          <li>
            Reviews from verified buyers only, so ratings reflect people who
            actually own the garment.
          </li>
        </ul>
      </StaticSection>

      <StaticSection id="contact" heading="Talk to us">
        <p>
          Questions about fit, fabric, or an order already placed? Our team
          answers Monday to Friday, 9AM–6PM.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/contact"
            className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800"
          >
            Contact Us
          </Link>
          <Link
            to="/faq"
            className="rounded-full border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-900 transition hover:border-black"
          >
            Read the FAQ
          </Link>
        </div>
      </StaticSection>
    </StaticPageLayout>
  );
}
