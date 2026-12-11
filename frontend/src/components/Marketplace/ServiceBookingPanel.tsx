import { useState } from "react";
import { HiOutlineCalendarDays, HiOutlineCheckCircle } from "react-icons/hi2";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext.ts";
import { useMarketplace } from "../../context/marketplaceContext.ts";
import {
  useInteractionMutations,
  useListingBookingsQuery,
} from "../../hooks/queries/useInteractionsQueries.ts";
import type { BookingListing } from "../../types/listing.ts";

/**
 * Interactive appointment & quote booking panel for `booking` service listings.
 */
export default function ServiceBookingPanel({
  listing,
}: {
  listing: BookingListing;
}) {
  const { user } = useAuth();
  const { formatPrice } = useMarketplace();
  const { createBookingMutation } = useInteractionMutations(listing._id);
  const bookingsQuery = useListingBookingsQuery(listing._id);

  const slots = listing.availabilitySlots?.length
    ? listing.availabilitySlots
    : ["Tomorrow · 09:00 AM", "Tomorrow · 02:00 PM"];
  const areas = listing.serviceArea?.length
    ? listing.serviceArea
    : [listing.location?.subCity || listing.location?.city || "Addis Ababa"];

  const [selectedSlot, setSelectedSlot] = useState(slots[0]);
  const [selectedArea, setSelectedArea] = useState(areas[0]);
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(
    user?.addresses?.[0]?.phone || "",
  );
  const [notes, setNotes] = useState("");

  const handleBook = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = await createBookingMutation.mutateAsync({
        slot: selectedSlot,
        serviceArea: selectedArea,
        customerName,
        customerEmail: user?.email || "guest@example.com",
        customerPhone,
        notes,
      });
      setNotes("");
      toast.success(
        `Booking ${created._id} ${created.status} for ${created.slot} in ${created.serviceArea}!`,
      );
    } catch (err) {
      toast.error((err as Error).message || "Could not submit booking.");
    }
  };

  const bookings = bookingsQuery.data || [];

  return (
    <div id="listing-primary-action" className="mt-7 space-y-5">
      <form
        onSubmit={handleBook}
        className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <HiOutlineCalendarDays className="h-4 w-4 text-blue-700" />
            Reserve Service Visit
          </p>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-blue-800 shadow-2xs">
            {formatPrice(listing.price, listing.currency || "USD")}
            {listing.pricingModel === "hourly" ? " / hr" : " flat rate"}
          </span>
        </div>

        {/* Service Sub-City */}
        <div>
          <label
            htmlFor="booking-service-area"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700"
          >
            Service Location / Sub-City
          </label>
          <select
            id="booking-service-area"
            value={selectedArea}
            onChange={(event) => setSelectedArea(event.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        {/* Time Slots */}
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
            Select Available Window
          </p>
          <div className="flex flex-wrap gap-2">
            {slots.map((slot) => {
              const active = selectedSlot === slot;
              return (
                <button
                  type="button"
                  key={slot}
                  aria-pressed={active}
                  onClick={() => setSelectedSlot(slot)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-gray-300 bg-white text-slate-700 hover:border-blue-600"
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contact Details */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="booking-customer-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Your Name
            </label>
            <input
              id="booking-customer-name"
              type="text"
              required
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              placeholder="e.g., Hanna Tesfaye"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="booking-customer-phone"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Phone Number
            </label>
            <input
              id="booking-customer-phone"
              type="tel"
              required
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              placeholder="+251-9..."
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="booking-job-notes"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Issue Summary (optional)
          </label>
          <input
            id="booking-job-notes"
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="e.g., Kitchen sink mixer replacement"
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={createBookingMutation.isPending}
          className="w-full rounded-2xl bg-blue-700 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-blue-800 disabled:opacity-60"
        >
          {createBookingMutation.isPending
            ? "Scheduling..."
            : listing.pricingModel === "quote"
              ? "Request Service Quote"
              : "Confirm Booking"}
        </button>
      </form>

      {bookings.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-blue-200 bg-white p-4 text-xs">
          <p className="font-bold uppercase tracking-wide text-blue-800">
            Your Confirmed Appointments ({bookings.length})
          </p>
          {bookings.slice(0, 3).map((b) => (
            <div
              key={b._id}
              className="flex items-center justify-between gap-2 rounded-xl bg-blue-50/70 px-3 py-2"
            >
              <div>
                <p className="flex items-center gap-1 font-bold text-slate-900">
                  <HiOutlineCheckCircle className="h-4 w-4 text-blue-700" />
                  {b._id} · {b.slot}
                </p>
                <p className="text-slate-600">
                  {b.serviceArea}
                  {b.notes ? ` — ${b.notes}` : ""}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                {b.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
