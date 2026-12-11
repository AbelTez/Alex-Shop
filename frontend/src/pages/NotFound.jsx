import { Link } from "react-router-dom";
import { HiOutlineArrowLeft, HiOutlineShoppingBag } from "react-icons/hi2";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
export default function NotFound() {
  useDocumentMeta({
    title: "Page Not Found",
    description:
      "The page you are looking for could not be found.",
    noIndex: true,
  });

  return (
    <section className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.35em] text-rabbit-red">
        Error 404
      </p>
      <h1 className="mt-4 text-4xl font-black tracking-tight text-gray-900 sm:text-5xl">
        Page not found
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-gray-500 sm:text-base">
        The page or product you are looking for might have been moved,
        archived, or the link may be incorrect.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-gray-800"
        >
          <HiOutlineArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <Link
          to="/collections/all"
          className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-900 transition hover:border-black hover:bg-gray-50"
        >
          <HiOutlineShoppingBag className="h-4 w-4" />
          Browse Collections
        </Link>
      </div>
    </section>
  );
}
