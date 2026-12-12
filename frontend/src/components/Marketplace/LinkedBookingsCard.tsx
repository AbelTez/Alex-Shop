import { HiOutlineCalendarDays, HiOutlineCheckCircle } from "react-icons/hi2";
import { Link } from "react-router-dom";
import type { BookingRecord } from "../../api/interactionsApi";

interface LinkedBookingsCardProps {
  bookings?: BookingRecord[] | null;
  headingLevel?: "h2" | "h3";
}

/**
 * Displays confirmed service/inspection bookings generated automatically when a
 * multi-vendor Buy+Book or vehicle inspection order is placed.
 */
export default function LinkedBookingsCard({
  bookings,
  headingLevel = "h2",
}: LinkedBookingsCardProps) {
  if (!Array.isArray(bookings) || bookings.length === 0) {
    return null;
  }

  const HeadingTag = headingLevel;

  return (
    <section
      aria-labelledby="linked-bookings-heading"
      className="my-5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <HeadingTag
          id="linked-bookings-heading"
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-950"
        >
          <HiOutlineCalendarDays className="h-4 w-4 text-indigo-700" aria-hidden="true" />
          Confirmed Service & Inspection Bookings ({bookings.length})
        </HeadingTag>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-900 ring-1 ring-indigo-200">
          $0 Service Shipping
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        {bookings.map((booking) => (
          <div
            key={booking._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-white px-4 py-3 text-xs"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-indigo-900">
                  {booking._id}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-900">
                  <HiOutlineCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {booking.status}
                </span>
              </div>
              <p className="mt-1 font-semibold text-slate-900">
                {booking.listingName}
              </p>
              <p className="mt-0.5 text-slate-600">
                Slot: <strong className="text-slate-900">{booking.slot}</strong> ·
                Area: <strong className="text-slate-900">{booking.serviceArea}</strong>
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-bold text-slate-900">
                ${Number(booking.quotedPrice || 0).toFixed(2)}
              </p>
              <Link
                to={`/product/${booking.listingId}`}
                className="mt-1 inline-block text-[11px] font-semibold text-indigo-800 hover:underline"
              >
                View Service
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
