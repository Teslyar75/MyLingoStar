export type RootTabs = {
  Today: undefined;
  Learn: undefined;
  Quotes: undefined;
  Plan: undefined;
  Profile: undefined;
};

/** Полноэкранные экраны поверх вкладок: сканер слова и урок Мёрфи. */
export type RootStack = {
  Tabs: undefined;
  Scanner: { word?: string } | undefined;
  GrammarLesson: { id: string; title?: string } | undefined;
};
