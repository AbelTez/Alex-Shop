import { Link } from "react-router-dom";

/**
 * Shared shell for informational pages (About, Contact, FAQ, legal).
 * Keeps breadcrumbs, heading hierarchy, and prose width consistent.
 */
export default function StaticPageLayout({
  title,
  intro = "",
  lastUpdated = "",
  children,
}) {
  return (
    <div className="bg-[#f8f8f8] py-10 sm:py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-2 text-xs font-medium text-gray-500"
        >
          <Link to="/" className="hover:text-black">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-gray-900">{title}</span>
        </nav>

        <div className="rounded-4xl bg-white p-6 shadow-sm sm:p-10">
          <header>
            <h1 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
              {title}
            </h1>
            {intro && (
              <p className="mt-4 text-base leading-relaxed text-gray-600">
                {intro}
              </p>
            )}
            {lastUpdated && (
              <p className="mt-3 text-xs uppercase tracking-widest text-gray-400">
                Last updated {lastUpdated}
              </p>
            )}
          </header>

          <div className="mt-10 space-y-10">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** A titled section within a static page. */
export function StaticSection({ id, heading, children }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-xl font-bold tracking-tight text-gray-900">
        {heading}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-600">
        {children}
      </div>
    </section>
  );
}
