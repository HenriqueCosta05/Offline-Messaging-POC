import { getLocales } from 'expo-localization';

export const deviceLanguageTags = (): string[] => getLocales().map((locale) => locale.languageTag);
