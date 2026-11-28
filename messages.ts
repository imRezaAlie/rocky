import { LOCALES, type MessageKey } from './i18n';
export type {MessageKey};
/** Offline rules recognize all installed languages regardless of interface language. */
export function localAnswer(q:string):MessageKey{
  const s=q.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک');
  for(const key of ['tip','search','link','note'] as const){
    if(Object.values(LOCALES).some(pack=>pack.intents[key].test(s)))return key;
  }
  return 'fallback';
}
