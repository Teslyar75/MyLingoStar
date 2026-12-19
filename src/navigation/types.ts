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
  LanguageSetup: undefined;
  Scanner: {
    word?: string;
    taskId?: number;
    practiceWordId?: number;
    itemKey?: string;
    sentenceKeys?: string[];
  } | undefined;
  Grammar: undefined;
  GrammarLesson: {
    id: string;
    title?: string;
    source?: 'murphy' | 'advanced';
    moduleTitle?: string;
  } | undefined;
  Warehouse: undefined;
  Activity: undefined;
  Sets: { mode: 'cefr' | 'frequency' };
  SetWords: { id: string; title?: string };
  Verbs: undefined;
  VerbDetail: { lemma: string };
  PhrasalVerbs: undefined;
  WordFormation: undefined;
  Books: undefined;
  FreeBooks: undefined;
  BookReader: { id: number; title?: string; position?: number };
  TaskDetail: { id: number } | undefined;
  TaskEditor: { id?: number; teacher?: boolean; groupId?: number } | undefined;
  TeacherHome: undefined;
  TeacherGroup: { id: number; name?: string };
  TeacherProgress: { groupId?: number } | undefined;
  TeacherCoverage: undefined;
};
