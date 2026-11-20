import countries from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json';

countries.registerLocale(en);

/** Shorter everyday names where the official one is long. */
const SHORT = { US: 'United States', TW: 'Taiwan', GB: 'United Kingdom' };
export const DEFAULT_COUNTRY = SHORT.US;

/**
 * ISO 3166 countries as Select options ({ value: name, label: name, description: code }),
 * A–Z with the United States first. The name is what gets stored on the address.
 */
export const COUNTRY_OPTIONS = (() => {
  const all = Object.entries(countries.getNames('en', { select: 'official' })).map(([code, name]) => {
    const label = SHORT[code] || name;
    return { value: label, label, description: code };
  });
  all.sort((a, b) => a.label.localeCompare(b.label));
  const us = all.find((c) => c.description === 'US');
  return [us, ...all.filter((c) => c !== us)];
})();

/** Options for a saved value: keeps an older free-text country selectable. */
export const countryOptions = (current) =>
  current && !COUNTRY_OPTIONS.some((c) => c.value === current) ? [{ value: current, label: current, description: 'Saved value' }, ...COUNTRY_OPTIONS] : COUNTRY_OPTIONS;
