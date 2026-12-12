import { useEffect, useMemo, useRef, useState } from "react";
import { FaApplePay, FaLock, FaPaypal } from "react-icons/fa6";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/authContext";
import { useCart } from "../../context/cartContext";
import { useMarketplace } from "../../context/marketplaceContext";
import { useOrders } from "../../context/orderContext";
import { useProducts } from "../../context/productContext";
import { useChatThreadByIdQuery } from "../../hooks/queries/useChatQueries";
import { useBuyerRequestQuery } from "../../hooks/queries/useRequestsQueries";
import {
  buildBundledServiceCartItem,
  resolveCrossFlowBundles,
} from "../../utils/bundleHelpers";
import {
  ADDRESS_SUGGESTIONS,
  buildDiasporaShippingAddress,
  calculateCheckoutShipping,
  calculateCheckoutSummary,
  validateCardDetails,
  validateCheckoutContactAndShipping,
  validateDiasporaRecipient,
  validateEthiopianMobilePayment,
} from "../../utils/checkoutHelpers";
import { formatEthiopianPhone } from "../../utils/ethiopianDate";
import { buildQuoteCheckoutLine } from "../../utils/requestHelpers";
import { analytics } from "../../utils/analytics";
import CheckoutSummary from "./CheckoutSummary";
import DiasporaRecipientSection from "./DiasporaRecipientSection";
import PaypalButton from "./PaypalButton";
import TradeWaveButton from "./TradeWaveButton";
import {
  awaitTradeWavePayment,
  TRADE_WAVE_PARAM,
} from "../../lib/tradewave";

const EMPTY_SHIPPING = {
  firstName: "",
  lastName: "",
  address: "",
  city: "",
  postalCode: "",
  country: "United States",
  phone: "",
};

const EMPTY_DIASPORA = {
  enabled: false,
  payerName: "",
  payerCountry: "United States",
  settlementCurrency: "USD",
  recipientName: "",
  recipientPhone: "",
  recipientRelationship: "Mother",
  recipientCity: "Addis Ababa",
  recipientSubCity: "Bole",
  recipientLandmark: "",
  familyNote: "",
};

function formatCardNumber(value) {
  return value
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

function CheckoutForm({
  user,
  isAuthenticated,
  saveAddress,
  agreedOfferContext = null,
  acceptedQuoteContext = null,
  overrideItems = null,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    items,
    itemCount,
    hasUnavailableItems,
    appliedCoupon,
    isFreeShipping,
    clearCart,
  } = useCart();
  const { placeOrder } = useOrders();
  const { publishedProducts } = useProducts();
  const { t } = useMarketplace();
  const hasTrackedBeginCheckout = useRef(false);

  const offerPrimaryListing = useMemo(() => {
    if (!agreedOfferContext?.listingId) return null;
    return (
      publishedProducts.find(
        (item) => item._id === agreedOfferContext.listingId,
      ) || null
    );
  }, [agreedOfferContext, publishedProducts]);

  const inspectionOffering = useMemo(() => {
    if (!offerPrimaryListing) return null;
    return (
      resolveCrossFlowBundles(offerPrimaryListing, publishedProducts).find(
        (bundle) => bundle.bundleKind === "inspection",
      ) || null
    );
  }, [offerPrimaryListing, publishedProducts]);

  const [includeInspectionBundle, setIncludeInspectionBundle] = useState(false);
  const [inspectionSlot, setInspectionSlot] = useState("");
  const [inspectionArea, setInspectionArea] = useState("");

  const effectiveInspectionSlot =
    inspectionSlot ||
    inspectionOffering?.serviceListing?.availabilitySlots?.[0] ||
    "Tomorrow · 09:00 AM";
  const effectiveInspectionArea =
    inspectionArea ||
    inspectionOffering?.serviceListing?.serviceArea?.[0] ||
    "Kazanchis";

  const activeItems = useMemo(() => {
    const baseItems = overrideItems || items;
    if (
      !overrideItems ||
      !includeInspectionBundle ||
      !inspectionOffering ||
      !offerPrimaryListing
    ) {
      return baseItems;
    }
    const serviceItem = buildBundledServiceCartItem({
      primaryListing: offerPrimaryListing,
      offering: inspectionOffering,
      slot: effectiveInspectionSlot,
      serviceArea: effectiveInspectionArea,
    });
    return [...baseItems, serviceItem];
  }, [
    overrideItems,
    items,
    includeInspectionBundle,
    inspectionOffering,
    offerPrimaryListing,
    effectiveInspectionSlot,
    effectiveInspectionArea,
  ]);

  const effectiveItemCount = overrideItems ? activeItems.length : itemCount;
  const effectiveHasUnavailable = overrideItems ? false : hasUnavailableItems;
  const effectiveFreeShipping = useMemo(() => {
    if (!overrideItems) return isFreeShipping;
    return activeItems.reduce((sum, i) => sum + i.price * i.quantity, 0) >= 100;
  }, [overrideItems, activeItems, isFreeShipping]);

  const savedAddresses = user?.addresses || [];
  const defaultAddress =
    savedAddresses.find((a) => a.isDefault) || savedAddresses[0] || null;

  const [email, setEmail] = useState(user?.email || "");
  const [selectedAddressId, setSelectedAddressId] = useState(
    defaultAddress?._id || "new",
  );
  const [shippingAddress, setShippingAddress] = useState(() =>
    defaultAddress
      ? {
          firstName: defaultAddress.firstName || "",
          lastName: defaultAddress.lastName || "",
          address: defaultAddress.address || "",
          city: defaultAddress.city || "",
          postalCode: defaultAddress.postalCode || "",
          country: defaultAddress.country || "United States",
          phone: defaultAddress.phone || "",
        }
      : { ...EMPTY_SHIPPING },
  );
  const [saveNewAddress, setSaveNewAddress] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [shippingMethodId, setShippingMethodId] = useState("standard");
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState({ ...EMPTY_SHIPPING });

  const [paymentMethod, setPaymentMethod] = useState("card");
  const [cardDetails, setCardDetails] = useState({
    cardholderName: user?.name || "",
    cardNumber: "",
    expiry: "",
    cvc: "",
  });
  const [ethiopianPayDetails, setEthiopianPayDetails] = useState({
    phone: "",
    cbeAccount: "",
    chapaChannel: "Telebirr Wallet",
  });
  const [isPaypalReady, setIsPaypalReady] = useState(false);
  // Trade Wave works like PayPal here: pressing Place order reveals its
  // button rather than submitting, because the shopper pays on Trade
  // Wave's own page and comes back.
  const [isTradeWaveReady, setIsTradeWaveReady] = useState(false);
  const [tradeWaveSettling, setTradeWaveSettling] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [diasporaOrder, setDiasporaOrder] = useState(() => ({
    ...EMPTY_DIASPORA,
    payerName: user?.name || "",
  }));

  const effectiveCountry = diasporaOrder.enabled
    ? "Ethiopia"
    : shippingAddress.country;

  const summary = useMemo(
    () =>
      calculateCheckoutSummary({
        items: activeItems,
        appliedCoupon:
          !overrideItems && appliedCoupon && effectiveItemCount > 0
            ? appliedCoupon
            : null,
        shippingMethodId,
        country: effectiveCountry,
      }),
    [
      activeItems,
      overrideItems,
      appliedCoupon,
      effectiveItemCount,
      shippingMethodId,
      effectiveCountry,
    ],
  );

  // Fire begin_checkout once per visit, after the cart has actually loaded.
  useEffect(() => {
    if (hasTrackedBeginCheckout.current || effectiveItemCount === 0) return;
    hasTrackedBeginCheckout.current = true;
    analytics.beginCheckout(activeItems, summary.total);
  }, [effectiveItemCount, activeItems, summary.total]);

  const standardQuote = useMemo(
    () =>
      calculateCheckoutShipping({
        shippingMethodId: "standard",
        country: effectiveCountry,
        isFreeStandardShipping: effectiveFreeShipping,
      }),
    [effectiveCountry, effectiveFreeShipping],
  );

  const expressQuote = useMemo(
    () =>
      calculateCheckoutShipping({
        shippingMethodId: "express",
        country: effectiveCountry,
        isFreeStandardShipping: effectiveFreeShipping,
      }),
    [effectiveCountry, effectiveFreeShipping],
  );

  const addressSuggestions = useMemo(() => {
    const q = shippingAddress.address.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return ADDRESS_SUGGESTIONS.filter((item) =>
      `${item.address} ${item.city} ${item.country}`.toLowerCase().includes(q),
    ).slice(0, 4);
  }, [shippingAddress.address]);

  const handleSelectSavedAddress = (addr) => {
    setSelectedAddressId(addr._id);
    setShippingAddress({
      firstName: addr.firstName || "",
      lastName: addr.lastName || "",
      address: addr.address || "",
      city: addr.city || "",
      postalCode: addr.postalCode || "",
      country: addr.country || "United States",
      phone: addr.phone || "",
    });
    setFieldErrors({});
  };

  const handleUseNewAddress = () => {
    setSelectedAddressId("new");
    setShippingAddress({ ...EMPTY_SHIPPING });
    setFieldErrors({});
  };

  const handleFillDemoGuestAddress = () => {
    if (!email.trim()) setEmail("shopper@example.com");
    setShippingAddress({
      firstName: "Alex",
      lastName: "Taylor",
      address: "123 Main St",
      city: "New York",
      postalCode: "10001",
      country: "United States",
      phone: "+1-555-0199",
    });
    setFieldErrors({});
    toast.info("Demo shipping details filled.");
  };

  const handleDiasporaChange = (nextDiaspora) => {
    setDiasporaOrder(nextDiaspora);
    if (
      nextDiaspora.enabled &&
      (paymentMethod === "telebirr" ||
        paymentMethod === "cbe_birr" ||
        paymentMethod === "chapa" ||
        paymentMethod === "tradewave" ||
        paymentMethod === "cod")
    ) {
      setPaymentMethod("card");
      setIsPaypalReady(false);
    }
  };

  const handleFillDemoDiaspora = () => {
    if (!email.trim()) setEmail("dawit.diaspora@example.com");
    setDiasporaOrder({
      enabled: true,
      payerName: user?.name || "Dawit Kebede",
      payerCountry: "United States",
      settlementCurrency: "USD",
      recipientName: "Tigist Alemu",
      recipientPhone: "0911234567",
      recipientRelationship: "Mother",
      recipientCity: "Addis Ababa",
      recipientSubCity: "Bole",
      recipientLandmark: "Bole Medhanialem, near Harmony Hotel",
      familyNote: "Call Tigist 30 mins before courier arrival",
    });
    setFieldErrors({});
    toast.info("Sample Diaspora Ethiopia recipient details filled.");
  };

  const handleClearFieldError = (key) => {
    if (!fieldErrors[key]) return;
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  // ONE ORDER ID PER CHECKOUT ATTEMPT, kept across the redirect.
  //
  // It becomes the payment's tx_ref, which is also Trade Wave's idempotency
  // key: the same id twice is refused rather than charged twice, so a shopper
  // who double-submits or reloads mid-payment cannot be billed again.
  const [tradeWaveOrderId] = useState(
    () => `TW-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
  );

  const submitFinalOrder = async ({
    resolvedPaymentMethod,
    isPaid,
    paymentDetails = null,
  }) => {
    if (effectiveHasUnavailable || effectiveItemCount === 0) {
      toast.error("Please remove unavailable items before checking out.");
      return;
    }

    setIsSubmitting(true);
    try {
      const billableItems = activeItems.filter(
        (item) => !item.isUnavailable && item.maxStock > 0,
      );

      if (
        isAuthenticated &&
        saveNewAddress &&
        selectedAddressId === "new"
      ) {
        await saveAddress({
          label: "Checkout",
          ...shippingAddress,
        });
      }

      const diasporaCheck = diasporaOrder.enabled
        ? validateDiasporaRecipient(diasporaOrder)
        : { isValid: true, errors: {}, normalized: null };

      const resolvedShippingAddress = diasporaCheck.normalized
        ? buildDiasporaShippingAddress(diasporaCheck.normalized)
        : { ...shippingAddress };

      const payerParts = String(diasporaCheck.normalized?.payerName || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);

      const resolvedBillingAddress = sameAsShipping
        ? diasporaCheck.normalized
          ? {
              firstName: payerParts[0] || resolvedShippingAddress.firstName,
              lastName: payerParts.slice(1).join(" ") || "Diaspora",
              address: "Diaspora Online USD Checkout",
              city: diasporaCheck.normalized.payerCountry || "United States",
              postalCode: "00000",
              country: diasporaCheck.normalized.payerCountry || "United States",
            }
          : { ...shippingAddress }
        : { ...billingAddress };

      const orderPayload = {
        userId: user?._id || null,
        customerEmail: email.trim().toLowerCase(),
        isGuest: !isAuthenticated,
        settlementCurrency: "USD",
        paymentMethod: resolvedPaymentMethod,
        paymentDetails,
        isPaid,
        paidAt: isPaid ? new Date().toISOString() : null,
        shippingMethod: summary.shippingMethod,
        shippingMethodId: summary.shippingMethodId,
        shippingAddress: resolvedShippingAddress,
        billingAddress: resolvedBillingAddress,
        diasporaOrder: diasporaCheck.normalized || undefined,
        appliedCouponCode:
          !overrideItems && summary.couponEligible ? appliedCoupon?.code : null,
        acceptedOffer: agreedOfferContext || undefined,
        acceptedQuote: acceptedQuoteContext || undefined,
        orderItems: billableItems.map((item) => ({
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          price: item.price,
          image: item.image,
          sellerId: item.sellerId || "seller-rabbit",
          sellerName: item.sellerName || "Rabbit Flagship",
          sellerSlug: item.sellerSlug,
          categoryId: item.categoryId,
          itemType: item.itemType,
          serviceBooking: item.serviceBooking,
        })),
        subtotal: summary.subtotal,
        discount: summary.discountAmount,
        shippingCost: summary.shippingCost,
        tax: summary.tax,
        totalPlatformCommission: summary.totalPlatformCommission,
        totalPrice: summary.total,
      };

      const createdOrder = await placeOrder(orderPayload);
      analytics.purchase({
        ...createdOrder,
        appliedCoupon: overrideItems ? null : appliedCoupon,
      });
      if (!agreedOfferContext && !acceptedQuoteContext) {
        clearCart();
      }
      toast.success(`Order #${createdOrder._id} placed!`);
      navigate(`/order-confirmation/${createdOrder._id}`, {
        state: { order: createdOrder },
      });
    } catch (err) {
      toast.error(err?.message || "Unable to complete order. Please check stock.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // COMING BACK FROM TRADE WAVE. The shopper returns to
  // /checkout?tw_ref=<order id>; returning proves they came back, not that
  // they paid, so the payment is confirmed with Trade Wave before the order is
  // placed. A payment can read `pending` for up to half a minute while the
  // rail's callback is applied, which is why this waits rather than deciding
  // on the first answer.
  const [checkoutParams] = useSearchParams();
  const tradeWaveReturnRef = checkoutParams.get(TRADE_WAVE_PARAM);
  const settledRef = useRef(false);
  useEffect(() => {
    if (!tradeWaveReturnRef || settledRef.current) return;
    settledRef.current = true;
    setTradeWaveSettling(true);

    let cancelled = false;
    (async () => {
      try {
        const result = await awaitTradeWavePayment(tradeWaveReturnRef);
        if (cancelled) return;

        if (result.paid) {
          window.sessionStorage.removeItem("tradewave:pending");
          toast.success("Payment confirmed by Trade Wave.");
          await submitFinalOrder({
            resolvedPaymentMethod: "Trade Wave",
            isPaid: true,
            paymentDetails: {
              provider: "Trade Wave",
              reference: result.reference,
              txRef: result.txRef,
              rail: result.method,
              amountEtb: result.amount,
              feeEtb: result.charge,
            },
          });
          return;
        }

        if (result.status === "failed") {
          toast.error("Trade Wave declined the payment. Nothing was charged.");
        } else if (result.timedOut) {
          toast.error(
            "Trade Wave has not confirmed this payment yet. Nothing has been charged twice — check again in a moment.",
          );
        } else {
          toast.error("That payment was not completed.");
        }
      } catch (err) {
        if (!cancelled) toast.error(err?.message || "Could not confirm the payment.");
      } finally {
        if (!cancelled) setTradeWaveSettling(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // submitFinalOrder is intentionally not a dependency: it changes on every
    // render and this must run once per return.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeWaveReturnRef]);

  const validateBaseCheckout = () => {
    let nextErrors = {};
    if (diasporaOrder.enabled) {
      const trimmedEmail = String(email || "").trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        nextErrors.email = "Valid email address is required.";
      }
      const diasporaValidation = validateDiasporaRecipient(diasporaOrder);
      nextErrors = { ...nextErrors, ...diasporaValidation.errors };
    } else {
      const contactValidation = validateCheckoutContactAndShipping({
        email,
        shippingAddress,
      });
      nextErrors = { ...contactValidation.errors };
    }

    if (!sameAsShipping) {
      if (!billingAddress.address.trim()) {
        nextErrors.billingAddress = "Billing street address is required.";
      }
      if (!billingAddress.city.trim()) {
        nextErrors.billingCity = "Billing city is required.";
      }
      if (!billingAddress.country.trim()) {
        nextErrors.billingCountry = "Billing country is required.";
      }
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleExpressCheckout = (providerName) => {
    if (effectiveHasUnavailable || effectiveItemCount === 0) return;
    if (!validateBaseCheckout()) {
      toast.error(
        "Complete your email & shipping address (or click Fill Demo Details) for Express Pay.",
      );
      return;
    }
    void submitFinalOrder({
      resolvedPaymentMethod: providerName,
      isPaid: true,
      paymentDetails: { provider: providerName, express: true },
    });
  };

  const handlePlaceOrderSubmit = (event) => {
    event.preventDefault();
    if (effectiveHasUnavailable || effectiveItemCount === 0) return;
    if (!validateBaseCheckout()) {
      toast.error("Please check the highlighted contact and shipping fields.");
      return;
    }

    if (paymentMethod === "paypal") {
      setIsPaypalReady(true);
      return;
    }

    if (paymentMethod === "tradewave") {
      // Reveals the Trade Wave button. The order is NOT placed here: it is
      // placed when the shopper comes back and the payment is confirmed.
      setIsTradeWaveReady(true);
      return;
    }

    if (paymentMethod === "card") {
      const cardValidation = validateCardDetails(cardDetails);
      if (!cardValidation.isValid) {
        setFieldErrors((prev) => ({ ...prev, ...cardValidation.errors }));
        toast.error("Please check your card payment details.");
        return;
      }
      const last4 = cardDetails.cardNumber.replace(/\D/g, "").slice(-4);
      void submitFinalOrder({
        resolvedPaymentMethod: `Card •••• ${last4}`,
        isPaid: true,
        paymentDetails: { last4 },
      });
      return;
    }

    if (
      paymentMethod === "telebirr" ||
      paymentMethod === "cbe_birr" ||
      paymentMethod === "chapa"
    ) {
      const ethValidation = validateEthiopianMobilePayment({
        method: paymentMethod,
        phone: ethiopianPayDetails.phone,
        cbeAccount: ethiopianPayDetails.cbeAccount,
        chapaChannel: ethiopianPayDetails.chapaChannel,
      });
      if (!ethValidation.isValid) {
        setFieldErrors((prev) => ({ ...prev, ...ethValidation.errors }));
        toast.error("Please verify your Ethiopian mobile payment details.");
        return;
      }

      const methodLabels = {
        telebirr: "Telebirr",
        cbe_birr: "CBE Birr",
        chapa: "Chapa",
      };
      void submitFinalOrder({
        resolvedPaymentMethod: methodLabels[paymentMethod],
        isPaid: true,
        paymentDetails: {
          provider: methodLabels[paymentMethod],
          phone: ethValidation.normalizedPhone,
          channel:
            paymentMethod === "chapa"
              ? ethiopianPayDetails.chapaChannel
              : undefined,
          accountRef: ethiopianPayDetails.cbeAccount
            ? ethiopianPayDetails.cbeAccount.slice(-4)
            : undefined,
        },
      });
      return;
    }

    // Cash on Delivery
    void submitFinalOrder({
      resolvedPaymentMethod: "Cash on Delivery",
      isPaid: false,
    });
  };

  const handlePaypalSuccess = (detail) => {
    void submitFinalOrder({
      resolvedPaymentMethod: "PayPal",
      isPaid: true,
      paymentDetails: { paypalOrderId: detail?.id || "PAYPAL" },
    });
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
      {/* Left Form Column */}
      <div className="space-y-6 lg:col-span-7">
        {agreedOfferContext && (
          <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-xs text-emerald-950">
            <div>
              <p className="font-bold uppercase tracking-wider text-emerald-800">
                Escrow Offer Handoff · Negotiated Deal Locked
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                Paying agreed price of $
                {Number(agreedOfferContext.agreedPriceUsd).toLocaleString()} (from{" "}
                {agreedOfferContext.sellerName})
              </p>
              <p className="mt-1 opacity-85">
                Payment is held safely in Rabbit Escrow until you confirm delivery
                or local inspection.
              </p>
            </div>

            {inspectionOffering && (
              <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-slate-900">
                <label
                  htmlFor="checkout-add-inspection"
                  className="flex cursor-pointer items-start gap-2.5"
                >
                  <input
                    id="checkout-add-inspection"
                    type="checkbox"
                    checked={includeInspectionBundle}
                    onChange={(event) =>
                      setIncludeInspectionBundle(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-emerald-800"
                  />
                  <span className="flex-1">
                    <span className="block text-xs font-bold text-slate-900">
                      Add {inspectionOffering.serviceListing.name} (+$
                      {inspectionOffering.bundledServicePriceUsd.toFixed(2)} · Save{" "}
                      {inspectionOffering.discountPercent}% · $0 shipping)
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-600">
                      Partner: {inspectionOffering.serviceListing.seller?.storeName}{" "}
                      · Splits payment cleanly across vehicle seller and certified mechanic.
                    </span>
                  </span>
                </label>

                {includeInspectionBundle && (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="checkout-inspection-area"
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700"
                      >
                        Inspection Hub
                      </label>
                      <select
                        id="checkout-inspection-area"
                        value={effectiveInspectionArea}
                        onChange={(event) =>
                          setInspectionArea(event.target.value)
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {(
                          inspectionOffering.serviceListing.serviceArea || [
                            "Kazanchis",
                          ]
                        ).map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-inspection-slot"
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700"
                      >
                        Inspection Slot
                      </label>
                      <select
                        id="checkout-inspection-slot"
                        value={effectiveInspectionSlot}
                        onChange={(event) =>
                          setInspectionSlot(event.target.value)
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        {(
                          inspectionOffering.serviceListing
                            .availabilitySlots || ["Tomorrow · 09:00 AM"]
                        ).map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Express Pay Bar */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <p className="mb-3 text-center text-xs font-semibold uppercase tracking-widest text-gray-500">
            Express Checkout
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              disabled={isSubmitting || effectiveHasUnavailable}
              onClick={() => handleExpressCheckout("Shop Pay Express")}
              className="flex items-center justify-center rounded-xl bg-[#5A31F4] px-4 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              Shop Pay
            </button>
            <button
              type="button"
              disabled={isSubmitting || effectiveHasUnavailable}
              onClick={() => handleExpressCheckout("Apple Pay Express")}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-black px-4 py-3 text-sm font-bold text-white transition hover:bg-gray-800 disabled:opacity-50"
            >
              <FaApplePay className="h-6 w-6" />
              <span>Pay</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting || effectiveHasUnavailable}
              onClick={() => {
                setPaymentMethod("paypal");
                if (validateBaseCheckout()) {
                  setIsPaypalReady(true);
                } else {
                  toast.info(
                    "Enter your email & shipping address below, then click Pay with PayPal.",
                  );
                }
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FFC439] px-4 py-3 text-sm font-bold text-[#003087] transition hover:brightness-95 disabled:opacity-50"
            >
              <FaPaypal className="h-4 w-4" />
              <span>PayPal</span>
            </button>
          </div>
        </section>

        <form onSubmit={handlePlaceOrderSubmit} className="space-y-6">
          {/* Contact Information (Guest or Auth) */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-900">
                Contact Information
              </h2>
              {isAuthenticated ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Signed in as {user?.name}
                </span>
              ) : (
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Have an account? Sign in
                </Link>
              )}
            </div>

            <div>
              <label
                htmlFor="checkout-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600"
              >
                Email for order confirmation
              </label>
              <input
                id="checkout-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: "" }));
                  }
                }}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.email}
                </p>
              )}
              {!isAuthenticated && (
                <p className="mt-2 text-xs text-gray-500">
                  Checking out as guest — no account required.
                </p>
              )}
            </div>
          </section>

          {/* Diaspora Buy-for-Family in Ethiopia Mode */}
          <DiasporaRecipientSection
            diaspora={diasporaOrder}
            onChange={handleDiasporaChange}
            onFillDemo={handleFillDemoDiaspora}
            fieldErrors={fieldErrors}
            onClearError={handleClearFieldError}
            t={t}
          />

          {/* Standard Shipping Address (replaced by Diaspora Recipient when active) */}
          {diasporaOrder.enabled ? (
            <section className="rounded-2xl border border-gray-200 bg-white p-5 text-xs text-gray-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-gray-900">
                  Local Delivery Destination (Ethiopia)
                </h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  15% Ethiopia VAT &amp; Local Dispatch Applied
                </span>
              </div>
              <p className="mt-2">
                Dispatching directly to{" "}
                <strong className="text-gray-900">
                  {diasporaOrder.recipientName || "Family Recipient"}
                </strong>{" "}
                in{" "}
                <strong className="text-gray-900">
                  {diasporaOrder.recipientSubCity
                    ? `${diasporaOrder.recipientSubCity}, `
                    : ""}
                  {diasporaOrder.recipientCity || "Addis Ababa"}, Ethiopia
                </strong>
                .
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-gray-900">
                Shipping Address
              </h2>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={handleFillDemoGuestAddress}
                  className="text-xs font-semibold text-gray-600 underline hover:text-black"
                >
                  Fill Demo Details
                </button>
              )}
            </div>

            {/* Saved Address Selector */}
            {isAuthenticated && savedAddresses.length > 0 && (
              <div className="mb-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Saved Addresses
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      type="button"
                      key={addr._id}
                      onClick={() => handleSelectSavedAddress(addr)}
                      className={`rounded-xl border p-3 text-left text-xs transition ${
                        selectedAddressId === addr._id
                          ? "border-black bg-gray-50 ring-1 ring-black"
                          : "border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-gray-900">
                        <span>{addr.label || "Saved"}</span>
                        {addr.isDefault && (
                          <span className="rounded bg-black px-1.5 py-0.5 text-[10px] text-white">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-gray-600">
                        {addr.address}, {addr.city}
                      </p>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleUseNewAddress}
                    className={`rounded-xl border border-dashed p-3 text-left text-xs font-semibold transition ${
                      selectedAddressId === "new"
                        ? "border-black bg-gray-50 text-black"
                        : "border-gray-300 text-gray-600 hover:border-black"
                    }`}
                  >
                    + Use a new shipping address
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="firstName"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  First Name
                </label>
                <input
                  id="firstName"
                  type="text"
                  required
                  value={shippingAddress.firstName}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      firstName: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.firstName && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="lastName"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Last Name
                </label>
                <input
                  id="lastName"
                  type="text"
                  required
                  value={shippingAddress.lastName}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      lastName: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.lastName && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.lastName}
                  </p>
                )}
              </div>

              {/* Street Address with Autocomplete */}
              <div className="relative md:col-span-2">
                <label
                  htmlFor="address"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Street Address
                </label>
                <input
                  id="address"
                  type="text"
                  required
                  autoComplete="street-address"
                  value={shippingAddress.address}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => {
                    window.setTimeout(() => setShowSuggestions(false), 150);
                  }}
                  onChange={(e) => {
                    setShippingAddress({
                      ...shippingAddress,
                      address: e.target.value,
                    });
                    setShowSuggestions(true);
                  }}
                  placeholder="Start typing address (e.g. 123 Main St, 456 Bole Road)"
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.address && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.address}
                  </p>
                )}

                {showSuggestions && addressSuggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 z-20 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
                    {addressSuggestions.map((sug) => (
                      <li key={`${sug.address}-${sug.postalCode}`}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShippingAddress((prev) => ({
                              ...prev,
                              address: sug.address,
                              city: sug.city,
                              postalCode: sug.postalCode,
                              country: sug.country,
                            }));
                            setShowSuggestions(false);
                          }}
                          className="w-full px-4 py-2.5 text-left text-xs hover:bg-gray-50"
                        >
                          <span className="font-semibold text-gray-900">
                            {sug.address}
                          </span>{" "}
                          <span className="text-gray-500">
                            — {sug.city}, {sug.country} {sug.postalCode}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <label
                  htmlFor="city"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  City
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  value={shippingAddress.city}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      city: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.city && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.city}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="postalCode"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Postal Code
                </label>
                <input
                  id="postalCode"
                  type="text"
                  required
                  value={shippingAddress.postalCode}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      postalCode: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.postalCode && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.postalCode}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="country"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Country
                </label>
                <input
                  id="country"
                  type="text"
                  required
                  value={shippingAddress.country}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      country: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
                {fieldErrors.country && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.country}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Phone (Optional)
                </label>
                <input
                  id="phone"
                  type="text"
                  value={shippingAddress.phone}
                  onChange={(e) =>
                    setShippingAddress({
                      ...shippingAddress,
                      phone: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
            </div>

            {isAuthenticated && selectedAddressId === "new" && (
              <label className="mt-4 flex items-center gap-2 text-xs font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
                />
                Save this shipping address to my profile
              </label>
            )}
          </section>
          )}

          {/* Shipping Method */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-bold text-gray-900">
              Shipping Method
            </h2>
            <div className="space-y-3">
              {[standardQuote, expressQuote].map((method) => {
                const isSelected = shippingMethodId === method.id;
                return (
                  <label
                    key={method.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                      isSelected
                        ? "border-black bg-gray-50 ring-1 ring-black"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={isSelected}
                        onChange={() => setShippingMethodId(method.id)}
                        className="h-4 w-4 accent-black"
                      />
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {method.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          Estimated arrival: {method.etaLabel}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-gray-900">
                      {method.cost === 0 ? "Free" : `$${method.cost.toFixed(2)}`}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Billing Address */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="mb-3 text-lg font-bold text-gray-900">
              Billing Address
            </h2>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={sameAsShipping}
                onChange={(e) => setSameAsShipping(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
              />
              {diasporaOrder.enabled
                ? "Use overseas Diaspora payer profile for USD billing"
                : "Same as shipping address"}
            </label>

            {!sameAsShipping && (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Billing First Name
                  </label>
                  <input
                    type="text"
                    value={billingAddress.firstName}
                    onChange={(e) =>
                      setBillingAddress({
                        ...billingAddress,
                        firstName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Billing Last Name
                  </label>
                  <input
                    type="text"
                    value={billingAddress.lastName}
                    onChange={(e) =>
                      setBillingAddress({
                        ...billingAddress,
                        lastName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Billing Street Address
                  </label>
                  <input
                    type="text"
                    value={billingAddress.address}
                    onChange={(e) =>
                      setBillingAddress({
                        ...billingAddress,
                        address: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.billingAddress && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.billingAddress}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Billing City
                  </label>
                  <input
                    type="text"
                    value={billingAddress.city}
                    onChange={(e) =>
                      setBillingAddress({
                        ...billingAddress,
                        city: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.billingCity && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.billingCity}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Billing Country
                  </label>
                  <input
                    type="text"
                    value={billingAddress.country}
                    onChange={(e) =>
                      setBillingAddress({
                        ...billingAddress,
                        country: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.billingCountry && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.billingCountry}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {t("checkout.paymentHeading")}
                {diasporaOrder.enabled && (
                  <span className="ml-2 rounded-full bg-indigo-100 px-2.5 py-0.5 align-middle text-[11px] font-bold uppercase text-indigo-900">
                    USD Locked
                  </span>
                )}
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                <FaLock className="h-3 w-3" />
                {t("checkout.encrypted")}
              </span>
            </div>

            {diasporaOrder.enabled && (
              <p className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-950">
                Diaspora USD Settlement active — settle in{" "}
                <strong>USD ($)</strong> using Card, PayPal, or Express Pay. Local
                ETB mobile wallets and Cash on Delivery are disabled for remote family
                deliveries.
              </p>
            )}

            <div
              className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3"
              role="group"
              aria-label={t("checkout.paymentHeading")}
            >
              {[
                { id: "card", label: "Credit Card", badge: "Global USD" },
                { id: "telebirr", label: "Telebirr", badge: "ET Mobile" },
                { id: "cbe_birr", label: "CBE Birr", badge: "Bank / Mobile" },
                { id: "chapa", label: "Chapa", badge: "ET Gateway" },
                { id: "tradewave", label: "Trade Wave", badge: "ET Gateway" },
                { id: "paypal", label: "PayPal", badge: "Global USD" },
                { id: "cod", label: "Cash on Delivery", badge: "Pay on Arrival" },
              ].map((opt) => {
                const disabledInDiaspora =
                  diasporaOrder.enabled && opt.id !== "card" && opt.id !== "paypal";
                return (
                <button
                  type="button"
                  key={opt.id}
                  disabled={disabledInDiaspora}
                  aria-pressed={paymentMethod === opt.id}
                  onClick={() => {
                    if (disabledInDiaspora) return;
                    setPaymentMethod(opt.id);
                    setIsPaypalReady(false);
                    setFieldErrors((prev) => ({
                      ...prev,
                      ethiopianPhone: undefined,
                      cbeAccount: undefined,
                      chapaChannel: undefined,
                    }));
                  }}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                    disabledInDiaspora
                      ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400 opacity-60"
                      : paymentMethod === opt.id
                        ? "border-black bg-black text-white"
                        : "border-gray-200 text-gray-700 hover:border-black"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`mt-0.5 text-[10px] font-medium ${
                      disabledInDiaspora
                        ? "text-gray-400"
                        : paymentMethod === opt.id
                          ? "text-gray-300"
                          : "text-gray-500"
                    }`}
                  >
                    {disabledInDiaspora ? "USD only in Diaspora" : opt.badge}
                  </span>
                </button>
                );
              })}
            </div>

            {paymentMethod === "card" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Cardholder Name
                  </label>
                  <input
                    type="text"
                    value={cardDetails.cardholderName}
                    onChange={(e) =>
                      setCardDetails({
                        ...cardDetails,
                        cardholderName: e.target.value,
                      })
                    }
                    placeholder="Alex Taylor"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.cardholderName && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.cardholderName}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Card Number (Simulated Local Payment)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardDetails.cardNumber}
                    onChange={(e) =>
                      setCardDetails({
                        ...cardDetails,
                        cardNumber: formatCardNumber(e.target.value),
                      })
                    }
                    placeholder="4242 4242 4242 4242"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.cardNumber && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.cardNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Expiration (MM/YY)
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={cardDetails.expiry}
                    onChange={(e) =>
                      setCardDetails({
                        ...cardDetails,
                        expiry: e.target.value,
                      })
                    }
                    placeholder="12/28"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.expiry && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.expiry}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    CVC
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={cardDetails.cvc}
                    onChange={(e) =>
                      setCardDetails({
                        ...cardDetails,
                        cvc: e.target.value.replace(/\D/g, ""),
                      })
                    }
                    placeholder="123"
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {fieldErrors.cvc && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.cvc}
                    </p>
                  )}
                </div>
              </div>
            )}

            {paymentMethod === "paypal" && isPaypalReady && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-center">
                <p className="mb-3 text-xs font-medium text-gray-600">
                  Complete payment with PayPal
                </p>
                <PaypalButton
                  key={`${summary.total}-${shippingMethodId}`}
                  amount={summary.total}
                  onSuccess={handlePaypalSuccess}
                  onError={() =>
                    toast.error("PayPal payment failed. Please try again.")
                  }
                />
              </div>
            )}

            {tradeWaveSettling && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <span className="font-semibold">Confirming your payment with Trade Wave…</span>{" "}
                This can take up to a minute while the rail reports back. Don't
                refresh — your order is placed only once the payment is
                confirmed, and the same order can't be charged twice.
              </div>
            )}

            {paymentMethod === "tradewave" && isTradeWaveReady && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-center">
                <p className="mb-3 text-xs font-medium text-gray-600">
                  Complete payment with Trade Wave
                </p>
                <TradeWaveButton
                  amountUsd={summary.total}
                  orderId={tradeWaveOrderId}
                  customer={{
                    firstName: shippingAddress.firstName,
                    lastName: shippingAddress.lastName,
                    email,
                    phone: shippingAddress.phone,
                  }}
                  onRedirecting={(payment) => {
                    // Remembered so the order can be finished when the shopper
                    // returns: the browser leaves the site in between.
                    window.sessionStorage.setItem(
                      "tradewave:pending",
                      JSON.stringify({
                        txRef: payment.txRef,
                        amountEtb: payment.amountEtb,
                      }),
                    );
                  }}
                  onError={(err) =>
                    toast.error(err?.message || "Trade Wave could not start the payment.")
                  }
                />
              </div>
            )}

            {paymentMethod === "cod" && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
                Pay with cash or mobile transfer upon delivery. Your order will
                be placed immediately with payment status{" "}
                <span className="font-semibold text-gray-900">
                  Pending Payment
                </span>
                .
              </div>
            )}

            {(paymentMethod === "telebirr" ||
              paymentMethod === "cbe_birr" ||
              paymentMethod === "chapa") && (
              <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-emerald-900">
                    {paymentMethod === "telebirr" &&
                      "Telebirr Instant USSD / SuperApp Push"}
                    {paymentMethod === "cbe_birr" &&
                      "Commercial Bank of Ethiopia · CBE Birr"}
                    {paymentMethod === "chapa" &&
                      "Chapa Hosted Local Payment Gateway"}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setEthiopianPayDetails((prev) => ({
                        ...prev,
                        phone: "+251 91 123 4567",
                        cbeAccount: "1000234567890",
                      }))
                    }
                    className="rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Fill Demo +251 Number
                  </button>
                </div>

                {paymentMethod === "chapa" && (
                  <div>
                    <label
                      htmlFor="chapa-channel-select"
                      className="mb-1 block text-xs font-semibold text-gray-700"
                    >
                      Chapa Wallet / Bank Rail
                    </label>
                    <select
                      id="chapa-channel-select"
                      value={ethiopianPayDetails.chapaChannel}
                      onChange={(e) =>
                        setEthiopianPayDetails({
                          ...ethiopianPayDetails,
                          chapaChannel: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                    >
                      <option value="Telebirr Wallet">Telebirr Wallet</option>
                      <option value="CBE Birr">CBE Birr</option>
                      <option value="Awash Birr">Awash Birr</option>
                      <option value="Amole / Dashen">Amole / Dashen</option>
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="ethiopian-mobile-input"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Ethiopian Mobile Number (+251)
                  </label>
                  <input
                    id="ethiopian-mobile-input"
                    type="tel"
                    value={ethiopianPayDetails.phone}
                    onChange={(e) =>
                      setEthiopianPayDetails({
                        ...ethiopianPayDetails,
                        phone: e.target.value,
                      })
                    }
                    placeholder="+251 91 123 4567 or 0911234567"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                  {ethiopianPayDetails.phone.trim() && (
                    <p className="mt-1 text-[11px] text-gray-600">
                      Formatted:{" "}
                      <span className="font-mono font-semibold text-gray-900">
                        {formatEthiopianPhone(ethiopianPayDetails.phone)}
                      </span>
                    </p>
                  )}
                  {fieldErrors.ethiopianPhone && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.ethiopianPhone}
                    </p>
                  )}
                </div>

                {paymentMethod === "cbe_birr" && (
                  <div>
                    <label
                      htmlFor="cbe-account-input"
                      className="mb-1 block text-xs font-semibold text-gray-700"
                    >
                      CBE Account Number (optional if mobile entered)
                    </label>
                    <input
                      id="cbe-account-input"
                      type="text"
                      inputMode="numeric"
                      value={ethiopianPayDetails.cbeAccount}
                      onChange={(e) =>
                        setEthiopianPayDetails({
                          ...ethiopianPayDetails,
                          cbeAccount: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="1000234567890"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                    />
                    {fieldErrors.cbeAccount && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.cbeAccount}
                      </p>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-emerald-900">
                  Authorized payments enter{" "}
                  <span className="font-semibold">Rabbit Escrow Held</span>{" "}
                  immediately and release only after buyer confirmation.
                </p>
              </div>
            )}

            {/* Submit Button */}
            <div className="mt-6">
              {effectiveHasUnavailable ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
                  Remove sold-out or unavailable items in your Order Summary
                  before placing your order.
                </div>
              ) : paymentMethod === "paypal" && isPaypalReady ? null : paymentMethod ===
                  "tradewave" && isTradeWaveReady ? null : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-black py-3.5 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting
                    ? "Placing Order..."
                    : paymentMethod === "paypal"
                      ? `Continue to PayPal ($${summary.total.toFixed(2)})`
                      : agreedOfferContext
                        ? `${t("checkout.payAgreedPrice")} ($${summary.total.toFixed(2)})`
                        : diasporaOrder.enabled
                          ? `Place Diaspora USD Order ($${summary.total.toFixed(2)})`
                          : `${t("checkout.placeOrder")} ($${summary.total.toFixed(2)})`}
                </button>
              )}
            </div>
          </section>
        </form>
      </div>

      {/* Right Summary Column */}
      <div className="lg:col-span-5">
        <CheckoutSummary
          summary={summary}
          country={effectiveCountry}
          overrideItems={overrideItems ? activeItems : null}
          diasporaOrder={diasporaOrder}
        />
      </div>
    </div>
  );
}

export default function Checkout() {
  const { items } = useCart();
  const { user, isAuthenticated, saveAddress } = useAuth();
  const [searchParams] = useSearchParams();
  const offerThreadId = searchParams.get("threadId") || "";
  const offerId = searchParams.get("offerId") || "";
  const offerThreadQuery = useChatThreadByIdQuery(offerThreadId || undefined);

  const requestId = searchParams.get("requestId") || "";
  const quoteId = searchParams.get("quoteId") || "";
  const isAcceptedQuoteFlow = Boolean(requestId && quoteId);
  const quoteRequestQuery = useBuyerRequestQuery(
    isAcceptedQuoteFlow ? requestId : undefined,
  );

  const isAgreedOfferFlow = Boolean(offerThreadId && offerId);

  if (isAgreedOfferFlow && offerThreadQuery.isPending) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center text-sm text-gray-500">
        Loading your agreed offer & Escrow checkout details...
      </div>
    );
  }

  const offerThread = offerThreadQuery.data;
  const acceptedOfferMsg = offerThread?.messages?.find(
    (m) => m.offer?.offerId === offerId && m.offer?.status === "accepted",
  );

  if (isAgreedOfferFlow && (!offerThread || !acceptedOfferMsg?.offer)) {
    const alreadyPaid = offerThread?.linkedOrderId;
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">
          {alreadyPaid
            ? "Agreed offer already settled"
            : "Accepted offer not ready for checkout"}
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          {alreadyPaid
            ? `Escrow Order #${alreadyPaid} is already active for this deal.`
            : "Ensure the seller has accepted your offer inside chat first."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {alreadyPaid && (
            <Link
              to={`/order/${alreadyPaid}`}
              className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white"
            >
              View Escrow Order
            </Link>
          )}
          <Link
            to="/messages"
            className="rounded-full border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-800"
          >
            Back to Messages
          </Link>
        </div>
      </div>
    );
  }

  if (isAgreedOfferFlow && offerThread && acceptedOfferMsg?.offer) {
    const negotiatedPrice = acceptedOfferMsg.offer.amountUsd;
    const negotiatedItems = [
      {
        sku: `AGREED-${offerId}`,
        productId: offerThread.listingId,
        slug: offerThread.listingSlug,
        name: `${offerThread.listingName} (Agreed Offer)`,
        brand: offerThread.sellerName,
        sellerId: offerThread.sellerId,
        sellerName: offerThread.sellerName,
        sellerSlug: offerThread.sellerSlug,
        categoryId: offerThread.listingCategoryId,
        color: "Negotiated",
        size: "Agreed Deal",
        price: negotiatedPrice,
        originalPrice: offerThread.listingPrice,
        maxStock: 1,
        image: offerThread.listingImage,
        quantity: 1,
        isUnavailable: false,
        unavailableReason: "",
      },
    ];

    return (
      <CheckoutForm
        key={`offer-${offerId}-${user?._id || "guest"}`}
        user={user}
        isAuthenticated={isAuthenticated}
        saveAddress={saveAddress}
        overrideItems={negotiatedItems}
        agreedOfferContext={{
          threadId: offerThread._id,
          offerId,
          listingId: offerThread.listingId,
          agreedPriceUsd: negotiatedPrice,
          sellerName: offerThread.sellerName,
        }}
      />
    );
  }

  // Reverse-marketplace path: an accepted seller quote is paid through the same
  // managed checkout as an agreed chat offer.
  if (isAcceptedQuoteFlow) {
    if (quoteRequestQuery.isPending) {
      return (
        <div className="mx-auto max-w-4xl px-6 py-20 text-center text-sm text-gray-500">
          Loading your accepted quote…
        </div>
      );
    }

    const quoteRequest = quoteRequestQuery.data;
    const quote = quoteRequest?.quotes?.find((item) => item._id === quoteId);

    if (!quoteRequest || !quote || (quote.status !== "accepted" && quote.status !== "paid")) {
      return (
        <div className="mx-auto max-w-2xl px-6 py-20 text-center">
          <h2 className="text-2xl font-bold text-gray-900">
            Quote not ready for checkout
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Accept a seller quote on your request before paying it.
          </p>
          <Link
            to="/requests"
            className="mt-6 inline-block rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white"
          >
            Back to My Requests
          </Link>
        </div>
      );
    }

    if (quote.status === "paid") {
      return (
        <div className="mx-auto max-w-2xl px-6 py-20 text-center">
          <h2 className="text-2xl font-bold text-gray-900">
            This quote is already paid
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            {quote.orderId
              ? `Escrow Order #${quote.orderId} is already active for this quote.`
              : "It has already been settled."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {quote.orderId && (
              <Link
                to={`/order/${quote.orderId}`}
                className="rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white"
              >
                View Escrow Order
              </Link>
            )}
            <Link
              to="/requests"
              className="rounded-full border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-800"
            >
              Back to My Requests
            </Link>
          </div>
        </div>
      );
    }

    return (
      <CheckoutForm
        key={`quote-${quoteId}-${user?._id || "guest"}`}
        user={user}
        isAuthenticated={isAuthenticated}
        saveAddress={saveAddress}
        overrideItems={[buildQuoteCheckoutLine(quoteRequest, quote)]}
        acceptedQuoteContext={{
          requestId: quoteRequest._id,
          quoteId: quote._id,
          requestTitle: quoteRequest.title,
          agreedPriceUsd: quote.priceUsd,
          sellerId: quote.sellerId,
          sellerName: quote.sellerName,
        }}
      />
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900">Your cart is empty</h2>
        <p className="mt-2 text-sm text-gray-500">
          Add items to your cart before proceeding to checkout.
        </p>
        <Link
          to="/collections/all"
          className="mt-6 inline-block rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
        >
          Browse Collections
        </Link>
      </div>
    );
  }

  return (
    <CheckoutForm
      key={user?._id || "guest"}
      user={user}
      isAuthenticated={isAuthenticated}
      saveAddress={saveAddress}
    />
  );
}
