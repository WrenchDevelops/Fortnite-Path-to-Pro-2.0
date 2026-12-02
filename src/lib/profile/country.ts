export const countries = [
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'MX', name: 'Mexico' },
  { code: 'BR', name: 'Brazil' },
  { code: 'AR', name: 'Argentina' },
  { code: 'CL', name: 'Chile' },
  { code: 'CO', name: 'Colombia' },
  { code: 'PE', name: 'Peru' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'IE', name: 'Ireland' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'BE', name: 'Belgium' },
  { code: 'PT', name: 'Portugal' },
  { code: 'PL', name: 'Poland' },
  { code: 'SE', name: 'Sweden' },
  { code: 'NO', name: 'Norway' },
  { code: 'DK', name: 'Denmark' },
  { code: 'FI', name: 'Finland' },
  { code: 'AT', name: 'Austria' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'CZ', name: 'Czechia' },
  { code: 'GR', name: 'Greece' },
  { code: 'TR', name: 'Turkey' },
  { code: 'UA', name: 'Ukraine' },
  { code: 'RU', name: 'Russia' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'JP', name: 'Japan' },
  { code: 'KR', name: 'South Korea' },
  { code: 'CN', name: 'China' },
  { code: 'IN', name: 'India' },
  { code: 'PH', name: 'Philippines' },
  { code: 'SG', name: 'Singapore' },
] as const;

export type CountryCode = (typeof countries)[number]['code'];

const names = new Map<string, string>(countries.map((country) => [country.code, country.name]));
const codes = countries.map((country) => country.code);

export function countryName(value: unknown) {
  return typeof value === 'string' ? names.get(value) ?? '' : '';
}

export function canonicalCountry(value: unknown) {
  return countryName(value) ? String(value) : '';
}

export function countryCodes() {
  return codes;
}

const timezoneCountries: Record<string, CountryCode> = {
  'America/New_York': 'US', 'America/Detroit': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Boise': 'US', 'America/Phoenix': 'US', 'America/Los_Angeles': 'US', 'America/Anchorage': 'US', 'America/Juneau': 'US', 'America/Sitka': 'US', 'America/Nome': 'US', 'America/Adak': 'US', 'America/Metlakatla': 'US', 'America/Yakutat': 'US', 'Pacific/Honolulu': 'US',
  'America/Indiana/Indianapolis': 'US', 'America/Indiana/Knox': 'US', 'America/Indiana/Marengo': 'US', 'America/Indiana/Petersburg': 'US', 'America/Indiana/Tell_City': 'US', 'America/Indiana/Vevay': 'US', 'America/Indiana/Vincennes': 'US', 'America/Indiana/Winamac': 'US',
  'America/Kentucky/Louisville': 'US', 'America/Kentucky/Monticello': 'US', 'America/North_Dakota/Beulah': 'US', 'America/North_Dakota/Center': 'US', 'America/North_Dakota/New_Salem': 'US', 'America/Menominee': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA', 'America/Moncton': 'CA',
  'America/Mexico_City': 'MX', 'America/Cancun': 'MX', 'America/Tijuana': 'MX', 'America/Monterrey': 'MX',
  'America/Sao_Paulo': 'BR', 'America/Manaus': 'BR', 'America/Fortaleza': 'BR', 'America/Recife': 'BR', 'America/Bahia': 'BR', 'America/Belem': 'BR',
  'America/Argentina/Buenos_Aires': 'AR', 'America/Argentina/Cordoba': 'AR', 'America/Santiago': 'CL', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Lisbon': 'PT', 'Europe/Warsaw': 'PL', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Europe/Prague': 'CZ', 'Europe/Athens': 'GR', 'Europe/Istanbul': 'TR', 'Europe/Kyiv': 'UA', 'Europe/Moscow': 'RU',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU', 'Australia/Adelaide': 'AU', 'Australia/Hobart': 'AU', 'Pacific/Auckland': 'NZ',
  'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Manila': 'PH', 'Asia/Singapore': 'SG',
};

function localeRegion(locale: string) {
  try {
    const region = new Intl.Locale(locale).region;
    return region && names.has(region) ? region : '';
  } catch {
    const match = locale.toUpperCase().match(/-([A-Z]{2})\b/);
    return match && names.has(match[1]) ? match[1] : '';
  }
}

/** Country for this device, from the locale region first and the timezone when the locale has none. */
export function detectCountry() {
  if (typeof Intl === 'undefined') return '';
  try {
    const locales = typeof navigator !== 'undefined' && navigator.languages?.length ? navigator.languages : [Intl.DateTimeFormat().resolvedOptions().locale];
    for (const locale of locales) {
      const region = localeRegion(locale);
      if (region) return region;
    }
  } catch { /* A missing locale falls through to the timezone. */ }
  try {
    return timezoneCountries[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? '';
  } catch {
    return '';
  }
}
