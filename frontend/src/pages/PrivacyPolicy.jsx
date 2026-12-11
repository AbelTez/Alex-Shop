import { Link } from "react-router-dom";
import StaticPageLayout, {
  StaticSection,
} from "../components/Common/StaticPageLayout";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export default function PrivacyPolicy() {
  useDocumentMeta({
    title: "Privacy Policy",
    description:
      "How Rabbit Store collects, uses, stores, and protects your personal information, and the rights you have over your data.",
  });

  return (
    <StaticPageLayout
      title="Privacy Policy"
      intro="This policy explains what information we collect when you browse or buy, why we collect it, and how you can control it."
      lastUpdated="11 December 2026"
    >
      <StaticSection id="collect" heading="1. Information we collect">
        <p>We collect only what we need to run the store:</p>
        <ul className="list-inside list-disc space-y-2">
          <li>
            <strong>Account details</strong> — your name, email address, and
            password when you register.
          </li>
          <li>
            <strong>Order details</strong> — shipping and billing addresses,
            phone number, items purchased, and payment method type. We never
            store full card numbers.
          </li>
          <li>
            <strong>Browsing activity</strong> — items viewed, saved to your
            wishlist, or left in your cart, so we can show you your history and
            keep your basket.
          </li>
          <li>
            <strong>Communications</strong> — messages you send us and whether
            you have subscribed to our newsletter.
          </li>
        </ul>
      </StaticSection>

      <StaticSection id="use" heading="2. How we use it">
        <ul className="list-inside list-disc space-y-2">
          <li>To process, ship, and support your orders.</li>
          <li>To handle returns, refunds, and restock alerts you ask for.</li>
          <li>
            To send marketing emails — only if you opted in, and you can
            unsubscribe from any of them.
          </li>
          <li>
            To understand which products and pages are popular, in aggregate,
            so we can improve the store.
          </li>
        </ul>
        <p>
          We do not sell your personal information, and we do not share it with
          third parties for their own marketing.
        </p>
      </StaticSection>

      <StaticSection id="storage" heading="3. Where your data lives">
        <p>
          Cart, wishlist, and recently-viewed history are stored in your own
          browser, not on our servers — clearing your site data removes them.
          Account, order, and review records are stored in our application
          database and retained for as long as your account is open, or as long
          as tax and accounting rules require for completed orders.
        </p>
      </StaticSection>

      <StaticSection id="cookies" heading="4. Cookies and similar technologies">
        <p>
          We use strictly necessary storage to keep you signed in and remember
          your basket. Analytics storage, which helps us measure how the store
          performs, is optional and only set if you accept it in the cookie
          banner. You can change that choice at any time from the banner link in
          the footer of your browser session.
        </p>
      </StaticSection>

      <StaticSection id="rights" heading="5. Your rights">
        <p>
          Depending on where you live, you may have the right to access, correct,
          export, or delete your personal information, and to object to
          processing based on legitimate interests. To exercise any of these,
          contact us and we will respond within 30 days.
        </p>
      </StaticSection>

      <StaticSection id="security" heading="6. Security">
        <p>
          Passwords are never shown back to you, payment details are handled by
          our payment processors rather than stored by us, and access to order
          data is limited to staff who need it. No system is perfectly secure, so
          please use a unique password for your account.
        </p>
      </StaticSection>

      <StaticSection id="children" heading="7. Children">
        <p>
          The store is not directed at children under 13, and we do not
          knowingly collect their information. If you believe a child has given
          us data, contact us and we will delete it.
        </p>
      </StaticSection>

      <StaticSection id="changes" heading="8. Changes and contact">
        <p>
          If we change this policy materially we will update the date above and,
          for significant changes, notify account holders by email. Questions
          about privacy can go to{" "}
          <a
            href="mailto:privacy@rabbitstore.com"
            className="font-semibold text-gray-900 underline hover:text-rabbit-red"
          >
            privacy@rabbitstore.com
          </a>{" "}
          or through our{" "}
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
        <strong>Note:</strong> Rabbit Store is a demonstration project. This
        policy is sample content illustrating the structure a real store needs
        and is not legal advice. Have a solicitor review your own policy before
        trading.
      </p>
    </StaticPageLayout>
  );
}
