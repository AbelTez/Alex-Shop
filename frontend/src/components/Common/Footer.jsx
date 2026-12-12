import { useState } from "react";
import { Link } from "react-router-dom";
import { TbBrandMeta } from "react-icons/tb";
import { RiTwitterXLine } from "react-icons/ri";
import { IoLogoInstagram } from "react-icons/io5";
import { FiPhoneCall } from "react-icons/fi";
import { HiOutlineMail } from "react-icons/hi";
import { toast } from "sonner";
import { subscribeToNewsletter } from "../../api/marketingApi";
import { analytics } from "../../utils/analytics";

const SHOP_LINKS = [
  { label: "Smartphones (Buy Now)", to: "/collections/smartphones" },
  { label: "Vehicles (Direct Deal)", to: "/collections/cars" },
  { label: "Plumbing Services", to: "/collections/plumbing" },
  { label: "Women's Collection", to: "/collections/women" },
  { label: "Men's Collection", to: "/collections/men" },
];

const SUPPORT_LINKS = [
  { label: "Post a Request", to: "/requests/new" },
  { label: "My Requests", to: "/requests" },
  { label: "Seller Leads Desk", to: "/seller/leads" },
  { label: "Become a Seller", to: "/become-seller" },
  { label: "Seller Dashboard", to: "/seller/dashboard" },
  { label: "Contact Us", to: "/contact" },
  { label: "FAQs", to: "/faq" },
  { label: "Track My Order", to: "/my-orders" },
];

const SOCIALS = [
  { icon: <TbBrandMeta className="h-5 w-5" />, link: "https://facebook.com", label: "Facebook" },
  { icon: <IoLogoInstagram className="h-5 w-5" />, link: "https://instagram.com", label: "Instagram" },
  { icon: <RiTwitterXLine className="h-5 w-5" />, link: "https://twitter.com", label: "X" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [error, setError] = useState("");

  const handleSubscribe = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const result = await subscribeToNewsletter(email);
      setPromoCode(result.promoCode);
      analytics.newsletterSignup(result.email);
      toast.success(
        result.alreadySubscribed
          ? `You're already subscribed — here's your code again: ${result.promoCode}`
          : `Subscribed. Use ${result.promoCode} for 10% off your first order.`,
      );
      setEmail("");
    } catch (err) {
      const message = err?.message || "Subscription failed. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <footer className="mt-20 border-t border-gray-200 bg-[#fafafa]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 py-16 md:grid-cols-2 lg:grid-cols-4 lg:px-10">
        {/* Newsletter */}
        <div>
          <h3 className="mb-5 text-xl font-semibold text-gray-900">
            Stay Updated
          </h3>

          <p className="mb-4 text-sm leading-6 text-gray-500">
            Be the first to hear about new collections, exclusive offers,
            seasonal sales, and fashion updates.
          </p>

          <p className="mb-6 text-sm font-medium text-gray-700">
            Sign up today and get{" "}
            <span className="font-semibold text-rabbit-red">10% OFF</span> your
            first order.
          </p>

          {promoCode ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm font-semibold text-emerald-900">
                You&apos;re on the list
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                Apply this code at checkout for 10% off:
              </p>
              <p className="mt-2 inline-block rounded-lg border border-dashed border-emerald-400 bg-white px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-emerald-900">
                {promoCode}
              </p>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubscribe} noValidate>
              <div className="relative">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address for newsletter
                </label>
                <HiOutlineMail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "newsletter-error" : undefined}
                  className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm outline-none transition duration-300 focus:border-black focus:ring-2 focus:ring-black/10"
                  required
                />
              </div>

              {error && (
                <p id="newsletter-error" role="alert" className="text-xs text-rabbit-red">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-black py-3 text-sm font-medium text-white transition duration-300 hover:bg-gray-800 disabled:opacity-60"
              >
                {isSubmitting ? "Subscribing…" : "Subscribe Now"}
              </button>
            </form>
          )}
        </div>

        {/* Shop */}
        <div>
          <h3 className="mb-5 text-xl font-semibold text-gray-900">Shop</h3>
          <ul className="space-y-3">
            {SHOP_LINKS.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  className="inline-block text-sm text-gray-500 transition duration-300 hover:translate-x-1 hover:text-black"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Support */}
        <div>
          <h3 className="mb-5 text-xl font-semibold text-gray-900">Support</h3>
          <ul className="space-y-3">
            {SUPPORT_LINKS.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  className="inline-block text-sm text-gray-500 transition duration-300 hover:translate-x-1 hover:text-black"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Social & Contact */}
        <div>
          <h3 className="mb-5 text-xl font-semibold text-gray-900">
            Follow Us
          </h3>

          <div className="mb-8 flex items-center gap-4">
            {SOCIALS.map((social) => (
              <a
                key={social.label}
                href={social.link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Rabbit Store on ${social.label}`}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 transition duration-300 hover:-translate-y-1 hover:border-black hover:bg-black hover:text-white"
              >
                {social.icon}
              </a>
            ))}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="mb-2 text-sm text-gray-500">Customer Support</p>
            <a
              href="tel:+11234567890"
              className="flex items-center text-lg font-semibold text-gray-900 transition hover:text-rabbit-red"
            >
              <FiPhoneCall className="mr-3 text-rabbit-red" />
              123-456-7890
            </a>
            <p className="mt-2 text-sm text-gray-500">Mon – Fri / 9AM – 6PM</p>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-6 text-center md:flex-row lg:px-10">
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Rabbit Store. All rights reserved.
          </p>

          <div className="flex items-center gap-6 text-sm text-gray-500">
            <Link to="/privacy-policy" className="transition hover:text-black">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition hover:text-black">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
