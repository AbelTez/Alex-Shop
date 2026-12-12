import { useEffect } from "react";

const SITE_NAME = "Rabbit Marketplace";
const DEFAULT_DESCRIPTION =
  "Rabbit Marketplace — buy goods, deal direct, and book services across Ethiopia. Free standard shipping over $100.";

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

function upsertLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
  return el;
}

/**
 * Sets per-route document title, meta description, canonical URL, Open Graph
 * tags, and an optional JSON-LD structured-data block.
 *
 * Search engines and link unfurlers read these; a single-page app has to set
 * them per route because the static index.html cannot.
 *
 * @param {object} options
 * @param {string} [options.title] Page title, suffixed with the site name.
 * @param {string} [options.description] Meta + og:description.
 * @param {string} [options.image] Absolute or root-relative og:image URL.
 * @param {object|null} [options.jsonLd] Structured data object (schema.org).
 * @param {boolean} [options.noIndex] Emit robots noindex (account pages).
 */
export function useDocumentMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  image = "",
  jsonLd = null,
  noIndex = false,
} = {}) {
  useEffect(() => {
    const previousTitle = document.title;
    const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
    document.title = fullTitle;

    const canonical = `${window.location.origin}${window.location.pathname}`;

    upsertMeta('meta[name="description"]', {
      name: "description",
      content: description,
    });
    upsertMeta('meta[property="og:title"]', {
      property: "og:title",
      content: fullTitle,
    });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description,
    });
    upsertMeta('meta[property="og:type"]', {
      property: "og:type",
      content: "website",
    });
    upsertMeta('meta[property="og:url"]', {
      property: "og:url",
      content: canonical,
    });
    upsertMeta('meta[name="twitter:card"]', {
      name: "twitter:card",
      content: image ? "summary_large_image" : "summary",
    });
    if (image) {
      upsertMeta('meta[property="og:image"]', {
        property: "og:image",
        content: image,
      });
    }
    upsertLink("canonical", canonical);

    const robots = document.head.querySelector('meta[name="robots"]');
    if (noIndex) {
      upsertMeta('meta[name="robots"]', {
        name: "robots",
        content: "noindex, nofollow",
      });
    } else if (robots) {
      robots.remove();
    }

    let scriptEl = null;
    if (jsonLd) {
      scriptEl = document.createElement("script");
      scriptEl.type = "application/ld+json";
      scriptEl.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(scriptEl);
    }

    return () => {
      document.title = previousTitle;
      if (scriptEl?.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    };
  }, [title, description, image, jsonLd, noIndex]);
}
