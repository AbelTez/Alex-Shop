import { Link } from "react-router-dom";
import StaticPageLayout, {
  StaticSection,
} from "../components/Common/StaticPageLayout";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export default function Terms() {
  useDocumentMeta({
    title: "Terms of Service",
    description:
      "The terms that govern your use of Rabbit Store, including orders, pricing, shipping, returns, reviews, and account responsibilities.",
  });

  return (
    <StaticPageLayout
      title="Terms of Service"
      intro="These terms govern your use of Rabbit Store. By placing an order you agree to them."
      lastUpdated="11 December 2026"
    >
      <StaticSection id="accounts" heading="1. Accounts">
        <p>
          You can browse and check out as a guest. If you create an account, you
          are responsible for keeping your password confidential and for
          activity under your account. Tell us promptly if you believe it has
          been accessed without your permission.
        </p>
      </StaticSection>

      <StaticSection id="orders" heading="2. Orders and acceptance">
        <p>
          Adding an item to your cart does not reserve it. Stock is confirmed at
          the moment you place the order, and an order is only accepted once we
          confirm it. If an item sells out between your adding it and checking
          out, we will tell you before payment rather than afterwards.
        </p>
        <p>
          We may decline or cancel an order where an item is unavailable, where
          pricing was listed in error, or where we suspect fraudulent use of a
          payment method. If we cancel an order you have paid for, you receive a
          full refund.
        </p>
      </StaticSection>

      <StaticSection id="pricing" heading="3. Pricing and promotions">
        <p>
          Prices are shown in US dollars and exclude tax, which is calculated at
          checkout based on your delivery destination. Promo codes apply to the
          item subtotal, may carry a minimum spend, and cannot be combined
          unless stated. Free standard shipping applies to domestic orders whose
          subtotal after any discount is over $100.
        </p>
      </StaticSection>

      <StaticSection id="shipping" heading="4. Shipping and risk">
        <p>
          Delivery estimates are estimates, not guarantees. Risk in the goods
          passes to you on delivery. If a parcel arrives damaged, contact us
          within 7 days with photographs and we will put it right.
        </p>
      </StaticSection>

      <StaticSection id="returns" heading="5. Returns and cancellations">
        <p>
          Unworn items with tags attached can be returned within 30 days of
          delivery. Orders may be cancelled while still Processing; once shipped,
          use the returns flow. Refunds are issued to the original payment
          method after we receive and inspect the item. Full details are in our{" "}
          <Link
            to="/faq#returns"
            className="font-semibold text-gray-900 underline hover:text-rabbit-red"
          >
            returns FAQ
          </Link>
          .
        </p>
      </StaticSection>

      <StaticSection id="reviews" heading="6. Reviews and submitted content">
        <p>
          Reviews may only be submitted by verified buyers of the product. By
          posting a review you grant us a non-exclusive right to display it on
          the store. We may remove content that is unlawful, abusive, or
          off-topic, but we do not edit reviews to make them more favourable.
        </p>
      </StaticSection>

      <StaticSection id="acceptable" heading="7. Acceptable use">
        <p>
          Do not attempt to disrupt the store, scrape it at a rate that degrades
          service for others, resell our product imagery, or use the store to
          break the law. We may suspend accounts that do.
        </p>
      </StaticSection>

      <StaticSection id="ip" heading="8. Intellectual property">
        <p>
          The Rabbit Store name, site design, copy, and photography belong to us
          or our licensors. You may not reproduce them commercially without
          written permission.
        </p>
      </StaticSection>

      <StaticSection id="liability" heading="9. Liability">
        <p>
          Nothing in these terms limits liability that cannot be limited by law,
          including for death or personal injury caused by negligence, or for
          fraud. Subject to that, our total liability for any order is limited to
          the amount you paid for it.
        </p>
      </StaticSection>

      <StaticSection id="changes" heading="10. Changes to these terms">
        <p>
          We may update these terms; the version in force is the one published
          when you place your order. Material changes will be dated above.
          Questions can go through our{" "}
          <Link
            to="/contact"
            className="font-semibold text-gray-900 underline hover:text-rabbit-red"
          >
            contact form
          </Link>
          .
        </p>
      </StaticSection>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
        <strong>Note:</strong> Rabbit Store is a demonstration project. These
        terms are sample content illustrating the structure a real store needs
        and are not legal advice. Have a solicitor review your own terms before
        trading.
      </p>
    </StaticPageLayout>
  );
}
