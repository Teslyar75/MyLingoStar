import type { PhrasalEntry, PhrasalVerb, PhrasalVerbsResponse } from './api/client';

export type VerbHub = {
  verb: string;
  ru: string;
  count: number;
};

export const DEFAULT_HIDE_TRANSLATION = true;

export function isHintRevealed(
  entryId: string,
  hideTranslation: boolean,
  holdingId: string | null,
): boolean {
  return !hideTranslation || holdingId === entryId;
}

export function isTranslationVisible(
  entryId: string,
  hideTranslation: boolean,
  peekedIds: ReadonlySet<string>,
): boolean {
  return !hideTranslation || peekedIds.has(entryId);
}

export function toggleKnownId(
  knownIds: ReadonlySet<string>,
  entryId: string,
): Set<string> {
  const next = new Set(knownIds);
  if (next.has(entryId)) next.delete(entryId);
  else next.add(entryId);
  return next;
}

export function verbKnownCounts(
  verb: PhrasalVerb,
  knownIds: ReadonlySet<string>,
): { known: number; total: number } {
  const total = verb.entries.length;
  const known = verb.entries.filter((e) => knownIds.has(e.id)).length;
  return { known, total };
}

export function micTargetText(entry: PhrasalEntry): string {
  if (entry.examples && entry.examples.length > 0 && entry.examples[0].en) {
    return entry.examples[0].en;
  }
  return entry.phrase.split(' / ')[0];
}

export function buildPracticeSentences(
  entry: PhrasalEntry,
): Array<{ en: string; ru: string }> {
  if (entry.examples && entry.examples.length > 0) {
    return entry.examples.map((ex) => ({ en: ex.en, ru: ex.ru || '' }));
  }
  return [{ en: entry.phrase.split(' / ')[0], ru: entry.meaning_ru || '' }];
}

export function verbHubs(data: PhrasalVerbsResponse): VerbHub[] {
  return data.verbs.map((v) => ({
    verb: v.verb,
    ru: v.ru,
    count: v.entries.length,
  }));
}

export function filterEntries(
  data: PhrasalVerbsResponse,
  verb: string,
  query: string,
): PhrasalEntry[] {
  if (!verb || !data.verbs.find((v) => v.verb === verb)) {
    const allEntries = data.verbs.flatMap((v) => v.entries);
    if (!query.trim()) return allEntries;
    const lowerQuery = query.trim().toLowerCase();
    return allEntries.filter((entry) => {
      const phraseLower = entry.phrase.toLowerCase();
      const meaningLower = entry.meaning_ru.toLowerCase();
      const particlesLower = entry.particles.join(' ').toLowerCase();
      const examplesLower = entry.examples.map((ex) => ex.en + ' ' + ex.ru).join(' ').toLowerCase();
      return (
        phraseLower.includes(lowerQuery) ||
        particlesLower.includes(lowerQuery) ||
        meaningLower.includes(lowerQuery) ||
        examplesLower.includes(lowerQuery)
      );
    });
  }

  const targetVerb = data.verbs.find((v) => v.verb === verb);
  const entries = targetVerb!.entries;
  if (!query.trim()) return entries;

  const lowerQuery = query.trim().toLowerCase();
  return entries.filter((entry) => {
    const phraseLower = entry.phrase.toLowerCase();
    const meaningLower = entry.meaning_ru.toLowerCase();
    const particlesLower = entry.particles.join(' ').toLowerCase();
    const examplesLower = entry.examples.map((ex) => ex.en + ' ' + ex.ru).join(' ').toLowerCase();
    return (
      phraseLower.includes(lowerQuery) ||
      particlesLower.includes(lowerQuery) ||
      meaningLower.includes(lowerQuery) ||
      examplesLower.includes(lowerQuery)
    );
  });
}

export function getSelectedVerbEntries(
  data: PhrasalVerbsResponse,
  verb: string,
): PhrasalEntry[] {
  const targetVerb = data.verbs.find((v) => v.verb === verb);
  return targetVerb?.entries ?? [];
}

export function getVerbInfo(
  data: PhrasalVerbsResponse,
  verb: string,
): { verb: string; ru: string; count: number } | null {
  const targetVerb = data.verbs.find((v) => v.verb === verb);
  if (!targetVerb) return null;
  return {
    verb: targetVerb.verb,
    ru: targetVerb.ru,
    count: targetVerb.entries.length,
  };
}
