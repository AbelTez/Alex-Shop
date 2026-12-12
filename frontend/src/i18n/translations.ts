export type AppLocale = "en" | "am";
export type TextDirection = "ltr" | "rtl";

/** RTL-ready architecture map for future RTL locales alongside EN/AM. */
const RTL_LOCALES = new Set<string>(["ar", "he", "ur"]);

export function getLocaleDirection(locale: AppLocale | string): TextDirection {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}

export const TRANSLATIONS: Record<AppLocale, Record<string, string>> = {
  en: {
    "nav.all": "All",
    "nav.men": "Men",
    "nav.women": "Women",
    "nav.phones": "Phones",
    "nav.cars": "Cars",
    "nav.plumbing": "Plumbing",
    "nav.sell": "Sell",
    "nav.signIn": "Sign In",
    "nav.admin": "Admin",
    "nav.messages": "Messages",
    "nav.wishlist": "Wishlist",
    "nav.cart": "Cart",
    "bar.locationLabel": "Location filter",
    "bar.sellerHub": "Seller Hub",
    "bar.dataSaver": "Data Saver",
    "bar.dataSaverOn": "Data Saver On",
    "bar.offline": "Offline Mode",
    "bar.queuedDrafts": "{count} draft(s) queued",
    "bar.syncNow": "Sync Now",
    "a11y.skipToMain": "Skip to main content",
    "checkout.title": "Checkout",
    "checkout.paymentHeading": "Payment",
    "checkout.encrypted": "Encrypted checkout",
    "checkout.placeOrder": "Place Order",
    "checkout.payAgreedPrice": "Pay Agreed Price in Escrow",
    "diaspora.modeTitle": "Diaspora Buy-for-Family in Ethiopia",
    "diaspora.modeBadge": "Pay in USD · Deliver in Ethiopia",
    "diaspora.usdLockNote":
      "USD settlement enforced — overseas payer is protected in Rabbit Escrow while family in Ethiopia receives local delivery & 6-digit PIN handoff.",
    "diaspora.recipientHeading": "Ethiopian Family Recipient",
    "alerts.saveSearch": "Save Search Alert",
    "alerts.watching": "Watching Search",
    "trust.verifiedSeller": "Verified Seller",
    "trust.legendBtn": "What badges guarantee",
    "trust.reportListing": "Report listing",
    "trust.messageSeller": "Message Seller",
    "escrow.title": "Rabbit Escrow Protection",
    "hero.tagline": "Addis Ababa to Worldwide · Three Flows",
    "hero.shopNow": "Shop Now",
    "requests.postTitle": "Post a Request",
    "requests.postSubtitle": "Describe what you need and let sellers compete with quotes.",
    "requests.postCta": "Post Request",
    "requests.myTitle": "My Requests",
    "requests.mySubtitle": "Compare the quotes sellers have sent you.",
    "requests.leadsTitle": "Open Buyer Leads",
    "requests.leadsSubtitle": "Buyers looking for what you sell. Send a quote to win the order.",
    "requests.navRequests": "Requests",
  },
  am: {
    "nav.all": "ሁሉም",
    "nav.men": "ወንዶች",
    "nav.women": "ሴቶች",
    "nav.phones": "ስልኮች",
    "nav.cars": "መኪናዎች",
    "nav.plumbing": "ቧንቧ",
    "nav.sell": "ሽጥ",
    "nav.signIn": "ግባ",
    "nav.admin": "አስተዳዳሪ",
    "nav.messages": "መልዕክቶች",
    "nav.wishlist": "ተወዳጆች",
    "nav.cart": "ጋሪ",
    "bar.locationLabel": "የቦታ ማጣሪያ",
    "bar.sellerHub": "የሻጭ ማዕከል",
    "bar.dataSaver": "ዳታ ቆጣቢ",
    "bar.dataSaverOn": "ዳታ ቆጣቢ በርቷል",
    "bar.offline": "ከመስመር ውጭ",
    "bar.queuedDrafts": "{count} ረቂቅ ተይዟል",
    "bar.syncNow": "አሁን አስምር",
    "a11y.skipToMain": "ወደ ዋናው ይዘት እለፍ",
    "checkout.title": "ክፍያ ማጠናቀቂያ",
    "checkout.paymentHeading": "የክፍያ ዘዴ",
    "checkout.encrypted": "የተጠበቀ ክፍያ",
    "checkout.placeOrder": "ትዕዛዝ አስገባ",
    "checkout.payAgreedPrice": "የተስማማውን ዋጋ በኤስክሮ ክፈል",
    "diaspora.modeTitle": "ከውጭ ሀገር ለቤተሰብ በኢትዮጵያ መግዣ",
    "diaspora.modeBadge": "በUSD ይክፈሉ · ኢትዮጵያ ውስጥ ይደርሳል",
    "diaspora.usdLockNote":
      "ክፍያ በUSD ተቆልፏል — ገንዘቡ በራቢት ኤስክሮ ተጠብቆ ቤተሰብዎ በ6-አሃዝ ፒን ሲረከብ ይለቀቃል።",
    "diaspora.recipientHeading": "የኢትዮጵያ ተቀባይ ዝርዝር",
    "alerts.saveSearch": "የፍለጋ ማንቂያ አስቀምጥ",
    "alerts.watching": "ክትትል ላይ ነው",
    "trust.verifiedSeller": "የተረጋገጠ ሻጭ",
    "trust.legendBtn": "ባጆች ምን ያረጋግጣሉ",
    "trust.reportListing": "ማስታወቂያ ሪፖርት አድርግ",
    "trust.messageSeller": "ለሻጭ መልዕክት ላክ",
    "escrow.title": "የራቢት ኤስክሮ ጥበቃ",
    "hero.tagline": "ከአዲስ አበባ እስከ ዓለም ዙሪያ",
    "hero.shopNow": "አሁን ይገበያዩ",
    "requests.postTitle": "ጥያቄ ያስገቡ",
    "requests.postSubtitle": "የሚፈልጉትን ይግለጹ፤ ሻጮች በዋጋ ይወዳደሩ።",
    "requests.postCta": "ጥያቄ አስገባ",
    "requests.myTitle": "ጥያቄዎቼ",
    "requests.mySubtitle": "ሻጮች የላኩልዎትን ዋጋዎች ያወዳድሩ።",
    "requests.leadsTitle": "ክፍት የገዢ ጥያቄዎች",
    "requests.leadsSubtitle": "የሚሸጡትን የሚፈልጉ ገዢዎች። ዋጋ ልከው ትዕዛዙን ያሸንፉ።",
    "requests.navRequests": "ጥያቄዎች",
  },
};

export function translate(
  locale: AppLocale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const raw =
    TRANSLATIONS[locale]?.[key] ?? TRANSLATIONS.en[key] ?? key;
  if (!vars) return raw;
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, "g"), String(v)),
    raw,
  );
}
