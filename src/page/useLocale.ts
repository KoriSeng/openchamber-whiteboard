import { useSyncExternalStore } from 'react';
import { getLocale, subscribeLocale } from '../shared/i18n.ts';

/** Subscribes React components to the shared UI locale store. */
export function useLocale() {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}
