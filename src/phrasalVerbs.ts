import type { PhrasalVerb, PhrasalEntry, PhrasalVerbsResponse } from './api/client';

export type VerbHub = {
  verb: string;
  ru: string;
  count: number;
};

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
    if (!query.trim()) {
      return allEntries;
    }
    const lowerQuery = query.trim().toLowerCase();
    return allEntries.filter((entry) => {
      const phraseLower = entry.phrase.toLowerCase();
      const meaningLower = entry.meaning_ru.toLowerCase();
      const particlesLower = entry.particles.join(' ').toLowerCase();
      const examplesLower = entry.examples
        .map((ex) => `${ex.en} ${ex.ru}`)
        .join(' ')
        .toLowerCase();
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

  if (!query.trim()) {
    return entries;
  }

  const lowerQuery = query.trim().toLowerCase();
  return entries.filter((entry) => {
    const phraseLower = entry.phrase.toLowerCase();
    const meaningLower = entry.meaning_ru.toLowerCase();
    const particlesLower = entry.particles.join(' ').toLowerCase();
    const examplesLower = entry.examples
      .map((ex) => `${ex.en} ${ex.ru}`)
      .join(' ')
      .toLowerCase();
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