import { useEffect, useMemo, useState } from "react";
import { FaRegStar, FaStar } from "react-icons/fa";
import { HiOutlineCheckBadge } from "react-icons/hi2";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { API_STORAGE_KEYS, STORAGE_SYNC_EVENT } from "../../api/mockClient";
import * as ordersApi from "../../api/ordersApi";
import * as reviewsApi from "../../api/reviewsApi";
import { useAuth } from "../../context/authContext";

function StarDisplay({ rating, sizeClass = "h-4 w-4" }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) =>
        star <= Math.round(rating) ? (
          <FaStar key={star} className={`${sizeClass} text-amber-400`} />
        ) : (
          <FaRegStar key={star} className={`${sizeClass} text-gray-300`} />
        ),
      )}
    </div>
  );
}

export default function ProductReviews({ product }) {
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const productId = product._id;

  const [reviewState, setReviewState] = useState({
    items: [],
    loadedId: "",
  });
  const [verifiedState, setVerifiedState] = useState({
    key: "",
    isVerified: false,
  });

  const [starFilter, setStarFilter] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("newest");

  const [ratingInput, setRatingInput] = useState(5);
  const [titleInput, setTitleInput] = useState("");
  const [commentInput, setCommentInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLoadingReviews = reviewState.loadedId !== productId;
  const verifyKey = `${user?.email || ""}|${productId}`;
  const isVerifiedBuyer =
    Boolean(isAuthenticated && verifiedState.key === verifyKey && verifiedState.isVerified);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = (delayMs, signal) =>
      reviewsApi
        .getReviewsByProductId(productId, { delayMs, signal })
        .then((items) => {
          if (!active) return;
          setReviewState({ items, loadedId: productId });
        })
        .catch((err) => {
          if (!active || err?.name === "AbortError") return;
          setReviewState((prev) => ({ ...prev, loadedId: productId }));
        });

    void load(120, controller.signal);

    const handleSync = () => void load(0);
    const handleStorage = (e) => {
      if (e.key === API_STORAGE_KEYS.REVIEWS) handleSync();
    };
    const handleInTab = (e) => {
      if (e.detail?.key === API_STORAGE_KEYS.REVIEWS) handleSync();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, [productId]);

  useEffect(() => {
    if (!isAuthenticated || !user?.email || !productId) return undefined;

    let active = true;
    const controller = new AbortController();

    const checkVerification = () =>
      ordersApi
        .hasPurchasedProduct(user.email, productId, { signal: controller.signal })
        .then((result) => {
          if (!active) return;
          setVerifiedState({ key: verifyKey, isVerified: result });
        })
        .catch(() => {});

    void checkVerification();

    const handleInTab = (e) => {
      if (e.detail?.key === API_STORAGE_KEYS.ORDERS) void checkVerification();
    };
    window.addEventListener(STORAGE_SYNC_EVENT, handleInTab);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener(STORAGE_SYNC_EVENT, handleInTab);
    };
  }, [isAuthenticated, user?.email, productId, verifyKey]);

  const reviews = useMemo(
    () => (reviewState.loadedId === productId ? reviewState.items : []),
    [reviewState, productId],
  );

  const ratingBreakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const review of reviews) {
      const r = Math.min(5, Math.max(1, Math.round(review.rating)));
      counts[r] += 1;
    }
    return counts;
  }, [reviews]);

  const visibleReviews = useMemo(() => {
    const filtered = reviews.filter((review) => {
      if (starFilter > 0 && Math.round(review.rating) !== starFilter) {
        return false;
      }
      if (verifiedOnly && !review.verifiedPurchase) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "highest") return b.rating - a.rating;
      if (sortBy === "lowest") return a.rating - b.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [reviews, starFilter, verifiedOnly, sortBy]);

  const handleSubmitReview = async (event) => {
    event.preventDefault();
    if (!commentInput.trim()) {
      toast.error("Please write a short review comment.");
      return;
    }

    setIsSubmitting(true);
    try {
      await reviewsApi.addReview(productId, {
        userName: user?.name,
        userEmail: user?.email,
        rating: ratingInput,
        title: titleInput,
        comment: commentInput,
      });
      setTitleInput("");
      setCommentInput("");
      setRatingInput(5);
      toast.success("Thank you! Your verified review has been published.");
    } catch (err) {
      toast.error(err?.message || "Could not submit review.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="customer-reviews"
      className="mt-16 rounded-3xl border border-gray-100 bg-gray-50 p-6 sm:p-8"
    >
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Column: Summary & Write Review */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gray-500">
              Customer Feedback
            </p>
            <h2 className="mt-1 text-2xl font-bold text-gray-900">
              Ratings & Reviews
            </h2>

            <div className="mt-4 flex items-center gap-4">
              <span className="text-4xl font-black text-gray-900">
                {Number(product.rating || 0).toFixed(1)}
              </span>
              <div>
                <StarDisplay rating={product.rating || 0} />
                <p className="mt-1 text-xs text-gray-500">
                  {product.numReviews || 0}{" "}
                  {product.numReviews === 1 ? "total rating" : "total ratings"}
                </p>
              </div>
            </div>
          </div>

          {/* Star Distribution Bars */}
          <div className="space-y-2 rounded-2xl border border-gray-100 bg-white p-4">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = ratingBreakdown[star];
              const pct =
                reviews.length > 0
                  ? Math.round((count / reviews.length) * 100)
                  : 0;
              return (
                <button
                  type="button"
                  key={star}
                  onClick={() =>
                    setStarFilter((prev) => (prev === star ? 0 : star))
                  }
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-1 text-xs transition ${
                    starFilter === star ? "bg-gray-100 font-bold" : "hover:bg-gray-50"
                  }`}
                >
                  <span className="w-8 text-left text-gray-700">{star} ★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-gray-500">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Verified-Buyer Write Review Form */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h3 className="text-base font-bold text-gray-900">Write a Review</h3>

            {!isAuthenticated ? (
              <div className="mt-2 text-xs text-gray-600">
                <p>
                  Only verified buyers can submit product reviews.{" "}
                  <Link
                    to="/login"
                    state={{ from: location }}
                    className="font-semibold text-blue-600 underline"
                  >
                    Sign in
                  </Link>{" "}
                  to verify your purchase.
                </p>
              </div>
            ) : !isVerifiedBuyer ? (
              <p className="mt-2 text-xs leading-relaxed text-gray-500">
                Verified purchase required — only customers with a completed
                order for{" "}
                <span className="font-semibold text-gray-800">
                  {product.name}
                </span>{" "}
                can post a review.
              </p>
            ) : (
              <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
                <div>
                  <span className="mb-1 block text-xs font-semibold text-gray-700">
                    Your Rating
                  </span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        aria-label={`Rate ${star} stars`}
                        onClick={() => setRatingInput(star)}
                        className="p-1 transition hover:scale-110"
                      >
                        {star <= ratingInput ? (
                          <FaStar className="h-5 w-5 text-amber-400" />
                        ) : (
                          <FaRegStar className="h-5 w-5 text-gray-300" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-title"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Headline
                  </label>
                  <input
                    id="review-title"
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="Summarize your experience"
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-comment"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Review
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    required
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="How did it fit, feel, and wear?"
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-black focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-black py-2.5 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-gray-800 disabled:opacity-50"
                >
                  {isSubmitting ? "Publishing..." : "Submit Verified Review"}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Filterable Review Feed */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
              />
              Verified buyers only
            </label>

            <div className="flex items-center gap-2">
              {starFilter > 0 && (
                <button
                  type="button"
                  onClick={() => setStarFilter(0)}
                  className="rounded-full bg-black px-3 py-1 text-xs font-semibold text-white"
                >
                  {starFilter} ★ ×
                </button>
              )}
              <select
                aria-label="Sort reviews"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 focus:border-black focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="highest">Highest Rating</option>
                <option value="lowest">Lowest Rating</option>
              </select>
            </div>
          </div>

          {isLoadingReviews ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl bg-white p-5"
                />
              ))}
            </div>
          ) : visibleReviews.length === 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white py-12 text-center">
              <p className="text-sm font-medium text-gray-600">
                {reviews.length === 0
                  ? "No written reviews yet."
                  : "No reviews match your active filter."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleReviews.map((review) => (
                <article
                  key={review._id}
                  className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold text-gray-900">
                        {review.userName}
                      </span>
                      {review.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <HiOutlineCheckBadge className="h-3.5 w-3.5" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-400">
                      {new Date(review.createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="mt-2">
                    <StarDisplay rating={review.rating} sizeClass="h-3.5 w-3.5" />
                  </div>

                  <h4 className="mt-2 text-sm font-semibold text-gray-900">
                    {review.title}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">
                    {review.comment}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
