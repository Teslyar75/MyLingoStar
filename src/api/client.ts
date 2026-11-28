/** Общий API-клиент мобильного клиента Star Typing.
 *
 * Адрес сервера берётся из EXPO_PUBLIC_API_URL. Значение по умолчанию — адрес
 * FastAPI из Android-эмулятора; на реальном телефоне нужно задать IP компьютера
 * с запущенным бэкендом.
 *
 * Токен живёт в expo-secure-store и уходит заголовком Authorization: Bearer —
 * точно так же, как веб-клиент передаёт его после cookie st_token.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'st_token';
const RAW_API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8000';
export const API_URL = RAW_API_URL.replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type Pilot = {
  id: number;
  callsign: string;
  display_name: string;
  skin: string;
  xp: number;
  accent?: string;
  avatar_data?: string;
  is_guest?: boolean;
};

export type AuthResponse = Pilot & { token: string };

export type WordOfDay = {
  id: number;
  word: string;
  translation: string;
  example: string;
  rank?: number;
  pos?: string;
};

/** Поля повторяют ответ GET /api/english/progress. */
export type EnglishProgress = {
  xp: number;
  rank: string;
  favorite: number;
  learned: number;
  inbox: number;
  due: number;
  streak_days?: number;
  best_streak?: number;
  daily_goal?: number;
  xp_today?: number;
  new_available?: number;
  level?: number;
  vocab_total?: number;
};

export type EnglishSet = {
  id: string;
  title?: string;
  name?: string;
  total: number;
  known: number;
};

export type ReviewRow = {
  id: number;
  word_id: number;
  word: string;
  grade: number;
  at: string | null;
};

/** Полная карточка слова из GET /api/english/lookup — основа мобильного сканера. */
export type WordDetail = {
  id: number;
  word: string;
  slug: string;
  translation: string;
  my_tr?: string;
  definition?: string;
  example?: string;
  example_ru?: string;
  ipa?: string;
  respelling?: string;
  pos?: string;
  difficulty?: string;
  rank?: number;
  notes?: string[];
  guide?: string;
  known?: boolean;
  wh_state?: string;
  sentences: Array<{ en: string; ru?: string; context?: string; context_ru?: string }>;
};

export type CefrLevelRow = {
  id: string;
  title?: string;
  total: number;
  known: number;
  unlocked: boolean;
  hint?: string;
};

export type CefrLevelDetail = {
  level: string;
  title: string;
  unlocked: boolean;
  hint?: string;
  total: number;
  known: number;
  page: number;
  pages: number;
  words: Array<{
    id: number;
    word: string;
    slug: string;
    translation?: string;
    ru?: string;
    ipa?: string;
    pos?: string;
    known?: boolean;
  }>;
};

export type GrammarLessonRow = {
  id: string;
  n: number;
  level: string;
  module: string;
  title: string;
  en: string;
  summary?: string;
  theory_count: number;
  exercise_count: number;
};

export type GrammarLesson = {
  id: string;
  n: number;
  level: string;
  module: string;
  title: string;
  en?: string;
  summary?: string;
  can_do?: string[];
  theory?: Array<{ h?: string; p?: string; formula?: string; table?: { head?: string[]; rows?: string[][] } }>;
  examples?: Array<{ en: string; ru?: string }>;
  traps?: Array<{ bad: string; good: string; why?: string }>;
  exercises?: Array<{ type: string; q: string; options?: string[]; a: number | string[]; why?: string }>;
  vocabulary?: Array<{ id?: number; word?: string; slug?: string; ru?: string; translation?: string }>;
};

// Expo SecureStore не имеет веб-реализации: для просмотра прототипа в браузере
// используем localStorage. На устройстве токен по-прежнему идёт в keychain/Keystore.
const webStorage = Platform.OS === 'web' ? globalThis.localStorage : undefined;

export async function getToken(): Promise<string | null> {
  if (webStorage) return webStorage.getItem(TOKEN_KEY);
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  if (webStorage) {
    webStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  if (webStorage) {
    webStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

type ApiOptions = Omit<RequestInit, 'body'> & { body?: unknown };

function errorFromDetail(detail: unknown, status: number): ApiError {
  if (typeof detail === 'string') return new ApiError(status, detail);
  if (detail && typeof detail === 'object') {
    const outer = detail as Record<string, unknown>;
    const inner = outer.detail;
    if (typeof inner === 'string') return new ApiError(status, inner);
    if (inner && typeof inner === 'object') {
      const body = inner as Record<string, unknown>;
      return new ApiError(
        status,
        typeof body.message === 'string' ? body.message : `HTTP ${status}`,
        typeof body.code === 'string' ? body.code : undefined,
      );
    }
  }
  return new ApiError(status, `HTTP ${status}`);
}

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> | undefined) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    body,
  });

  if (!response.ok) {
    const text = await response.text();
    let detail: unknown = text;
    try {
      detail = JSON.parse(text);
    } catch {
      // сервер вернул не JSON — оставляем сырой текст
    }
    throw errorFromDetail(detail, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const apiGet = <T>(path: string) => apiRequest<T>(path);
export const apiPost = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: 'POST', body });

export const login = (callsign: string, pin: string) =>
  apiPost<AuthResponse>('/api/pilots/login', { callsign, pin });

export const register = (callsign: string, pin: string) =>
  apiPost<AuthResponse>('/api/pilots/register', { callsign, pin });

export const currentPilot = () => apiGet<Pilot | null>('/api/pilots/me');
export const wordOfDay = () => apiGet<WordOfDay>('/api/english/word-of-day');
export const englishProgress = () => apiGet<EnglishProgress>('/api/english/progress');
export const englishSets = () => apiGet<EnglishSet[]>('/api/english/sets');
export const englishLog = (limit = 5) => apiGet<ReviewRow[]>(`/api/english/log?limit=${limit}`);

/** Сканер: одно слово на экран, те же данные, что десктоп берёт из vocab. */
export const lookupWord = (q: string) =>
  apiGet<WordDetail>(`/api/english/lookup?q=${encodeURIComponent(q.trim())}`);
export const markWordKnown = (wordId: number, known: boolean, myTr = '') =>
  apiPost<{ ok: boolean; known: boolean; wh_state: string }>('/api/english/known', {
    word_id: wordId,
    known,
    my_tr: myTr,
  });
export const sendWordToReview = (wordId: number) =>
  apiPost<{ ok: boolean; state: string }>('/api/english/warehouse/move', {
    word_id: wordId,
    state: 'away',
  });

/** Наборы A1–C2 и уроки Мёрфи — из общего бэкенда, без локальных копий. */
export const englishCefrLevels = () =>
  apiGet<{ total: number; known: number; levels: CefrLevelRow[]; ready?: boolean }>(
    '/api/english/cefr/levels',
  );
export const englishCefrLevel = (level: string, page = 0, pageSize = 24) =>
  apiGet<CefrLevelDetail>(
    `/api/english/cefr/${encodeURIComponent(level)}?page=${page}&page_size=${pageSize}`,
  );
export const grammarIndex = () =>
  apiGet<{ total: number; levels: string[]; lessons: GrammarLessonRow[] }>('/api/english/grammar/index');
export const grammarLesson = (id: string) =>
  apiGet<GrammarLesson>(`/api/english/grammar/lessons/${encodeURIComponent(id)}`);
