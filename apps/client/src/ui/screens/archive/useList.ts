// Names in a row as the player's language joins them ("a, b and c").
import { useMemo } from 'react';
import { useI18n } from '../../../i18n/i18n';

export function useList(): (names: readonly string[]) => string {
  const { locale } = useI18n();
  return useMemo(() => {
    const format = new Intl.ListFormat(locale === 'qps' ? 'en' : locale, { type: 'conjunction' });
    return (names) => format.format(names);
  }, [locale]);
}
