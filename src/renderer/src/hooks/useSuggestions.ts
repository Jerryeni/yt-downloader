import { useEffect, useRef, useState } from 'react';
import { SearchSuggestion } from '../types';

const DEBOUNCE_MS = 180;
const MAX_SUGGESTIONS = 10;

/**
 * Debounced autocomplete for the search box.
 *
 * Merges the user's own recent searches (shown first, and the only thing shown
 * while the box is empty) with live terms from YouTube's suggest endpoint.
 * Responses are sequence-checked so a slow reply for an old prefix cannot
 * replace the list for what the user is typing now.
 */
export function useSuggestions(
  query: string,
  recentSearches: string[],
  fetchSuggestions: (q: string) => Promise<string[]>,
  enabled: boolean
): SearchSuggestion[] {
  const [remote, setRemote] = useState<string[]>([]);
  const requestSeq = useRef(0);

  const trimmed = query.trim();

  useEffect(() => {
    if (!enabled || trimmed.length < 2) {
      setRemote([]);
      return;
    }

    const seq = ++requestSeq.current;
    const timer = setTimeout(async () => {
      const terms = await fetchSuggestions(trimmed);
      if (seq === requestSeq.current) {
        setRemote(terms);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [trimmed, enabled, fetchSuggestions]);

  const lower = trimmed.toLowerCase();

  const matchingRecents = (trimmed ? recentSearches.filter((t) => t.toLowerCase().includes(lower)) : recentSearches)
    .slice(0, 5)
    .map((term): SearchSuggestion => ({ term, source: 'recent' }));

  const seen = new Set(matchingRecents.map((s) => s.term.toLowerCase()));
  const remoteSuggestions = remote
    .filter((term) => !seen.has(term.toLowerCase()))
    .map((term): SearchSuggestion => ({ term, source: 'youtube' }));

  return [...matchingRecents, ...remoteSuggestions].slice(0, MAX_SUGGESTIONS);
}
