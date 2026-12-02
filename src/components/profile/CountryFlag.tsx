import { countryName } from '../../lib/profile/country';
import { flagMarkup } from './flags';
import './country-flag.css';

export function CountryFlag({ code }: { code?: string }) {
  const name = countryName(code);
  const markup = name ? flagMarkup(String(code)) : '';
  if (!name || !markup) return null;
  return <span className="avatar-flag" role="img" aria-label={name} dangerouslySetInnerHTML={{ __html: markup }} />;
}
