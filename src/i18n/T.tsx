/** Обычный React Native Text, но строковые дети проходят через словарь интерфейса.
 *
 * Неизвестные фразы остаются исходными — переводы живут на сервере и
 * подключаются постепенно, без второй копии в мобильном репозитории.
 */
import { Children } from 'react';
import type { ReactNode } from 'react';
import { Text as NativeText } from 'react-native';
import type { TextProps } from 'react-native';

import { useLanguage } from './LanguageContext';

export function Text({ children, ...props }: TextProps) {
  const { t } = useLanguage();
  return (
    <NativeText {...props}>
      {Children.map(children, (child: ReactNode) =>
        typeof child === 'string' ? t(child) : child,
      )}
    </NativeText>
  );
}
