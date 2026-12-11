import { useState } from "react";
import { FiPhoneCall, FiMail, FiClock } from "react-icons/fi";
import { toast } from "sonner";
import { submitContactMessage } from "../api/marketingApi";
import StaticPageLayout, {
  StaticSection,
} from "../components/Common/StaticPageLayout";
import { useAuth } from "../context/authContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const SUBJECTS = [
  "General enquiry",
  "Order status",
  "Returns & refunds",
  "Sizing & fit",
  "Wholesale",
];

export default function Contact() {
  const { user } = useAuth();
  useDocumentMeta({
    title: "Contact Us",
    description:
      "Get in touch with the Rabbit Store team about orders, sizing, returns, or wholesale enquiries.",
  });

  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    subject: SUBJECTS[0],
    message: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const setField = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setFieldErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const record = await submitContactMessage(form);
      setSentTo(record.email);
      toast.success("Message sent. We'll reply within one business day.");
      setForm((prev) => ({ ...prev, subject: SUBJECTS[0], message: "" }));
    } catch (err) {
      setFieldErrors(err?.fieldErrors || {});
      toast.error(err?.message || "Could not send your message.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (key) =>
    `w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition focus:ring-2 focus:ring-black/10 ${
      fieldErrors[key]
        ? "border-rabbit-red focus:border-rabbit-red"
        : "border-gray-300 focus:border-black"
    }`;

  return (
    <StaticPageLayout
      title="Contact Us"
      intro="Questions about an order, a size, or a return? Send us a note and we'll come back to you within one business day."
    >
      <StaticSection id="details" heading="Ways to reach us">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-5">
            <FiPhoneCall className="h-5 w-5 text-rabbit-red" />
            <p className="mt-3 text-xs uppercase tracking-widest text-gray-400">
              Phone
            </p>
            <a
              href="tel:+11234567890"
              className="mt-1 block text-sm font-semibold text-gray-900 hover:text-rabbit-red"
            >
              123-456-7890
            </a>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-5">
            <FiMail className="h-5 w-5 text-rabbit-red" />
            <p className="mt-3 text-xs uppercase tracking-widest text-gray-400">
              Email
            </p>
            <a
              href="mailto:support@rabbitstore.com"
              className="mt-1 block text-sm font-semibold text-gray-900 hover:text-rabbit-red"
            >
              support@rabbitstore.com
            </a>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-5">
            <FiClock className="h-5 w-5 text-rabbit-red" />
            <p className="mt-3 text-xs uppercase tracking-widest text-gray-400">
              Hours
            </p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              Mon – Fri, 9AM – 6PM
            </p>
          </div>
        </div>
      </StaticSection>

      <StaticSection id="form" heading="Send a message">
        {sentTo && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            Thanks — your message is in. We&apos;ll reply to{" "}
            <span className="font-semibold">{sentTo}</span>.
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="contact-name"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Name
              </label>
              <input
                id="contact-name"
                value={form.name}
                onChange={setField("name")}
                aria-invalid={Boolean(fieldErrors.name)}
                className={inputClass("name")}
              />
              {fieldErrors.name && (
                <p role="alert" className="mt-1 text-xs text-rabbit-red">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={setField("email")}
                aria-invalid={Boolean(fieldErrors.email)}
                className={inputClass("email")}
              />
              {fieldErrors.email && (
                <p role="alert" className="mt-1 text-xs text-rabbit-red">
                  {fieldErrors.email}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-subject"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              Subject
            </label>
            <select
              id="contact-subject"
              value={form.subject}
              onChange={setField("subject")}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-black focus:ring-2 focus:ring-black/10"
            >
              {SUBJECTS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              value={form.message}
              onChange={setField("message")}
              aria-invalid={Boolean(fieldErrors.message)}
              className={inputClass("message")}
            />
            {fieldErrors.message && (
              <p role="alert" className="mt-1 text-xs text-rabbit-red">
                {fieldErrors.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-full bg-black px-8 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
          >
            {isSubmitting ? "Sending…" : "Send Message"}
          </button>
        </form>
      </StaticSection>
    </StaticPageLayout>
  );
}
