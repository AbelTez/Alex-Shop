import { useMemo, useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import { Link } from "react-router-dom";
import StaticPageLayout, {
  StaticSection,
} from "../components/Common/StaticPageLayout";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const FAQ_GROUPS = [
  {
    id: "shipping",
    heading: "Shipping & delivery",
    items: [
      {
        q: "How much does shipping cost?",
        a: "Standard shipping is $10 domestically and $14 internationally, and it's free on domestic orders over $100. Express is $15 domestically and $22 internationally.",
      },
      {
        q: "How long will my order take?",
        a: "Standard delivery arrives in 4–7 business days. Express arrives in 1–2 business days. Orders placed after 2PM ship the next business day.",
      },
      {
        q: "Can I track my order?",
        a: "Yes. Every order gets a tracking number, visible on your order detail page along with a step-by-step shipment progress tracker.",
      },
    ],
  },
  {
    id: "returns",
    heading: "Returns & refunds",
    items: [
      {
        q: "What is your returns window?",
        a: "You have 30 days from delivery to return unworn items with tags still attached. Start a return from the order detail page once the order shows as Delivered.",
      },
      {
        q: "How do refunds work?",
        a: "Once we receive and inspect the return, refunds go back to the original payment method within 5–10 business days.",
      },
      {
        q: "Can I cancel an order?",
        a: "Orders can be cancelled while they're still Processing. Once an order ships, you'll need to use the returns flow instead.",
      },
    ],
  },
  {
    id: "sizing",
    heading: "Sizing & fit",
    items: [
      {
        q: "How do I know which size to pick?",
        a: "Every product page has a size guide measured garment-flat, plus the height and size worn by the model in the photographs.",
      },
      {
        q: "A size I want is unavailable — what now?",
        a: "Pick the colour and size you want and use the restock alert on the product page. We'll email you as soon as that exact combination is back in stock.",
      },
    ],
  },
  {
    id: "orders",
    heading: "Orders & payment",
    items: [
      {
        q: "Do I need an account to order?",
        a: "No. Checkout works as a guest with just an email address. Creating an account lets you save addresses, track orders, and reorder in one click.",
      },
      {
        q: "Which payment methods do you accept?",
        a: "Credit and debit cards, PayPal, and cash on delivery. Promo codes can be applied in the cart or at checkout.",
      },
      {
        q: "Can I review a product I haven't bought?",
        a: "Reviews are limited to verified buyers, so every rating comes from someone who actually owns the item.",
      },
    ],
  },
];

function FaqItem({ question, answer, isOpen, onToggle, panelId }) {
  return (
    <div className="border-b border-gray-100 last:border-b-0">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-gray-900 transition hover:text-rabbit-red"
        >
          {question}
          <FiChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </h3>
      <div
        id={panelId}
        hidden={!isOpen}
        className="pb-4 text-sm leading-relaxed text-gray-600"
      >
        {answer}
      </div>
    </div>
  );
}

export default function FAQ() {
  const [openKey, setOpenKey] = useState("shipping-0");

  // FAQPage structured data lets search engines surface these answers directly.
  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      ),
    }),
    [],
  );

  useDocumentMeta({
    title: "FAQ",
    description:
      "Answers on shipping costs and times, returns and refunds, sizing and fit, payment methods, and verified reviews at Rabbit Store.",
    jsonLd,
  });

  return (
    <StaticPageLayout
      title="Frequently Asked Questions"
      intro="Shipping, returns, sizing, and payment — answered. If something isn't covered here, our team is a message away."
    >
      {FAQ_GROUPS.map((group) => (
        <StaticSection key={group.id} id={group.id} heading={group.heading}>
          <div className="rounded-2xl border border-gray-100 bg-gray-50/40 px-5">
            {group.items.map((item, index) => {
              const key = `${group.id}-${index}`;
              return (
                <FaqItem
                  key={key}
                  panelId={`faq-panel-${key}`}
                  question={item.q}
                  answer={item.a}
                  isOpen={openKey === key}
                  onToggle={() =>
                    setOpenKey((prev) => (prev === key ? "" : key))
                  }
                />
              );
            })}
          </div>
        </StaticSection>
      ))}

      <StaticSection id="more-help" heading="Still need help?">
        <p>
          Our team answers Monday to Friday, 9AM–6PM, usually within one
          business day.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/contact"
            className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800"
          >
            Contact Us
          </Link>
          <Link
            to="/my-orders"
            className="rounded-full border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-900 transition hover:border-black"
          >
            Track My Order
          </Link>
        </div>
      </StaticSection>
    </StaticPageLayout>
  );
}
