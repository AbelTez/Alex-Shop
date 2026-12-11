export interface EthiopianDateParts {
  year: number;
  month: number; // 1..13
  day: number; // 1..30 (or 1..6 for Pagume)
  monthNameEn: string;
  monthNameAm: string;
}

const ETHIOPIAN_MONTHS: readonly { en: string; am: string }[] = [
  { en: "Meskerem", am: "መስከረም" },
  { en: "Tikimt", am: "ጥቅምት" },
  { en: "Hidar", am: "ኅዳር" },
  { en: "Tahsas", am: "ታኅሣሥ" },
  { en: "Tir", am: "ጥር" },
  { en: "Yekatit", am: "የካቲት" },
  { en: "Megabit", am: "መጋቢት" },
  { en: "Miyazya", am: "ሚያዝያ" },
  { en: "Ginbot", am: "ግንቦት" },
  { en: "Sene", am: "ሰኔ" },
  { en: "Hamle", am: "ሐምሌ" },
  { en: "Nehase", am: "ነሐሴ" },
  { en: "Pagume", am: "ጳጉሜ" },
];

// JDN of Meskerem 1, Year 1 E.C. (29 Aug 8 CE Julian)
const ETHIOPIAN_EPOCH_JDN = 1724221;

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/**
 * Converts a Gregorian `Date` or ISO date string to the Ethiopian calendar
 * (13 months including Pagume leap-day handling).
 */
export function toEthiopianDate(input: Date | string): EthiopianDateParts {
  const date = input instanceof Date ? input : new Date(input);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

  const jdn = gregorianToJdn(
    safeDate.getUTCFullYear(),
    safeDate.getUTCMonth() + 1,
    safeDate.getUTCDate(),
  );

  const daysSinceEpoch = jdn - ETHIOPIAN_EPOCH_JDN;
  const fourYearCycles = Math.floor(daysSinceEpoch / 1461);
  const rem = ((daysSinceEpoch % 1461) + 1461) % 1461;

  // An Ethiopian year is a leap year when `year % 4 === 3`, which is the third
  // year of each cycle (yearInCycle 2). So the cycle runs 365 + 365 + 366 + 365,
  // and only that third year reaches Pagume 6.
  let yearInCycle: number;
  let dayOfYear: number;
  if (rem < 365) {
    yearInCycle = 0;
    dayOfYear = rem;
  } else if (rem < 730) {
    yearInCycle = 1;
    dayOfYear = rem - 365;
  } else if (rem < 1096) {
    yearInCycle = 2;
    dayOfYear = rem - 730;
  } else {
    yearInCycle = 3;
    dayOfYear = rem - 1096;
  }

  const year = 4 * fourYearCycles + 1 + yearInCycle;
  const month = Math.min(13, Math.floor(dayOfYear / 30) + 1);
  const day = (dayOfYear % 30) + 1;
  const names = ETHIOPIAN_MONTHS[month - 1];

  return {
    year,
    month,
    day,
    monthNameEn: names.en,
    monthNameAm: names.am,
  };
}

/**
 * Formats dates natively in English Gregorian or Amharic Ethiopian Calendar (`ዓ.ም.`).
 */
export function formatMarketplaceDate(
  input: Date | string,
  locale: "en" | "am" = "en",
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";

  if (locale === "am") {
    const et = toEthiopianDate(date);
    return `${et.monthNameAm} ${et.day}፣ ${et.year} ዓ.ም.`;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Formats Ethiopian mobile numbers consistently into grouped `+251 9X XXX XXXX` display.
 */
export function formatEthiopianPhone(rawPhone: string | undefined | null): string {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  let national = digits;
  if (digits.startsWith("251")) {
    national = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length === 10) {
    national = digits.slice(1);
  }
  if (national.length === 9 && (national.startsWith("9") || national.startsWith("7"))) {
    return `+251 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
  }
  return String(rawPhone || "").trim() || "+251 91 100 0000";
}
