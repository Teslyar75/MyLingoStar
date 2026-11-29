/** Выбор языка — свойство аккаунта на сервере, а не локальный переключатель.
 *
 * Язык обучения определяет контент и правила, язык интерфейса — подписи.
 * Оба списка и словарь интерфейса приходят из основного сервиса; здесь нет
 * второй копии словарей или переводов.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import {
  learnLanguages,
  setPilotLanguages,
  uiDictionary,
  uiLanguages,
} from '../api/client';
import type { LanguageOption, PilotLanguages } from '../api/client';
import { useAuth } from '../auth/AuthContext';

type LanguageValue = {
  ready: boolean;
  /** true, когда сервер ещё не знает выбор — показываем экран первого запуска. */
  needsSetup: boolean;
  learningLanguage: string | null;
  interfaceLanguage: string | null;
  learnOptions: LanguageOption[];
  uiOptions: LanguageOption[];
  /** Перевод готовой фразы интерфейса; неизвестные строки остаются как есть. */
  t: (phrase: string) => string;
  /** Немедленная смена языка по тапу флага — без записи на сервер. */
  preview: (code: string) => void;
  save: (choice: PilotLanguages) => Promise<void>;
};

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pilot } = useAuth();
  const [ready, setReady] = useState(false);
  const [learningLanguage, setLearningLanguage] = useState<string | null>(null);
  const [interfaceLanguage, setInterfaceLanguage] = useState<string | null>(null);
  const [learnOptions, setLearnOptions] = useState<LanguageOption[]>([]);
  const [uiOptions, setUiOptions] = useState<LanguageOption[]>([]);
  const [dictionary, setDictionary] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    setLearningLanguage(pilot?.learning_language ?? null);
    /** Стартовый язык интерфейса — украинский; выбор можно сменить. */
    setInterfaceLanguage(pilot?.interface_language || 'uk');

    void (async () => {
      try {
        const [learn, ui] = await Promise.all([learnLanguages(), uiLanguages()]);
        if (!alive) return;
        setLearnOptions(learn.languages);
        setUiOptions(ui.languages);
      } catch {
        // Списки нужны только для экрана выбора; при ошибке покажем пустые.
      } finally {
        if (alive) setReady(true);
      }
    })();

    return () => {
      alive = false;
    };
  }, [pilot?.id, pilot?.learning_language, pilot?.interface_language]);

  useEffect(() => {
    let alive = true;
    setDictionary({});
    if (!interfaceLanguage) return;
    void (async () => {
      try {
        const data = await uiDictionary(interfaceLanguage);
        if (alive) setDictionary(data.strings);
      } catch {
        // Нет словаря — интерфейс остаётся на исходных подписях.
      }
    })();
    return () => {
      alive = false;
    };
  }, [interfaceLanguage]);

  /** Тап по флагу сразу переключает интерфейс: словарь подгружается, подписи меняются. */
  const preview = useCallback((code: string) => {
    setInterfaceLanguage(code);
  }, []);

  const save = useCallback(async (choice: PilotLanguages) => {
    const updated = await setPilotLanguages(choice);
    setLearningLanguage(updated.learning_language ?? choice.learning_language);
    setInterfaceLanguage(updated.interface_language ?? choice.interface_language);
  }, []);

  // Составные строки («Сегодня: {слово}. {подсказка}») приходят одним ребёнком Text.
  // Переводим по известным кускам, чтобы динамические значения не ломали перевод.
  const keysByLength = useMemo(
    () => Object.keys(dictionary).sort((a, b) => b.length - a.length),
    [dictionary],
  );

  const t = useCallback((phrase: string) => {
    if (dictionary[phrase]) return dictionary[phrase];
    if (!phrase) return phrase;
    let rest = phrase;
    let out = '';
    while (rest) {
      const key = keysByLength.find((item) => rest.startsWith(item));
      if (key) {
        out += dictionary[key];
        rest = rest.slice(key.length);
      } else {
        out += rest[0];
        rest = rest.slice(1);
      }
    }
    return out;
  }, [dictionary, keysByLength]);

  const value = useMemo<LanguageValue>(
    () => ({
      ready,
      needsSetup: ready && !!pilot && !learningLanguage,
      learningLanguage,
      interfaceLanguage,
      learnOptions,
      uiOptions,
      t,
      preview,
      save,
    }),
    [ready, pilot, learningLanguage, interfaceLanguage, learnOptions, uiOptions, t, preview, save],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}
