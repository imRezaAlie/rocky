import { en, type Locale, type UIKey, type MessageKey } from './locales/en';
import { fa } from './locales/fa';
// Add a locale here; TypeScript checks every UI, state and message key.
export const LOCALES={en,fa} satisfies Record<string,Locale>;
export type Language=keyof typeof LOCALES;
export type {UIKey,MessageKey,Locale};
export function normalizeLanguage(value:unknown):Language{return typeof value==='string'&&Object.prototype.hasOwnProperty.call(LOCALES,value)?value as Language:'en';}
export function locale(language:unknown):Locale{return LOCALES[normalizeLanguage(language)];}
export function languages(){return Object.entries(LOCALES).map(([id,pack])=>({id:id as Language,name:pack.name,dir:pack.dir}));}
export function translate(language:unknown,key:UIKey):string{return locale(language).ui[key]??en.ui[key];}
