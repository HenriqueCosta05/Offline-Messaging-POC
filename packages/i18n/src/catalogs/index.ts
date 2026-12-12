import { chat } from './chat';
import { common } from './common';
import { errors } from './errors';
import { onboarding } from './onboarding';
import { security } from './security';
import { settings } from './settings';

export const catalogs = { common, onboarding, chat, errors, settings, security };

export type Namespace = keyof typeof catalogs;

type PluralSuffix = '_zero' | '_one' | '_two' | '_few' | '_many' | '_other';

type WithoutPluralSuffix<K extends string> = K extends `${infer Base}${PluralSuffix}` ? Base : K;

/** Keys callers write: plural forms collapse to their base key (`unread_one` -> `unread`). */
export type TranslationKey<N extends Namespace> = WithoutPluralSuffix<keyof (typeof catalogs)[N]['en'] & string>;

export const NAMESPACES = Object.keys(catalogs) as Namespace[];
