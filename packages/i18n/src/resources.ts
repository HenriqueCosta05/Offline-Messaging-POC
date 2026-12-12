import { catalogs, NAMESPACES } from './catalogs';
import { SUPPORTED_LOCALES, type Locale } from './locale';

type Resources = Record<Locale, Record<string, Record<string, string>>>;

const resourcesFor = (locale: Locale) => Object.fromEntries(NAMESPACES.map((ns) => [ns, catalogs[ns][locale]]));

export const resources = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, resourcesFor(locale)])) as Resources;
