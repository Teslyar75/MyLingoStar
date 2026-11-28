export type RootTabs = {
  Today: undefined;
  Learn: undefined;
  Quotes: undefined;
  Plan: undefined;
  Profile: undefined;
};

/** Полноэкранные экраны поверх вкладок: сканер, склад, уроки и задания. */
export type RootStack = {
  Tabs: undefined;
  Scanner: { word?: string; taskId?: number } | undefined;
  Grammar: undefined;
  GrammarLesson: { id: string; title?: string } | undefined;
  Warehouse: undefined;
  TaskDetail: { id: number } | undefined;
  TaskEditor: { id?: number } | undefined;
};
