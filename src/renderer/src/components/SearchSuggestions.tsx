import React from 'react';
import { SearchSuggestion } from '../types';
import { Search, Clock, X, TrendingUp } from 'lucide-react';

interface SearchSuggestionsProps {
  suggestions: SearchSuggestion[];
  highlightedIndex: number;
  query: string;
  onSelect: (term: string) => void;
  onRemoveRecent: (term: string) => void;
  onClearRecents: () => void;
  onHighlight: (index: number) => void;
}

/** Bolds the portion of a suggestion the user has not typed yet. */
function renderTerm(term: string, query: string): React.ReactNode {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return term;

  const idx = term.toLowerCase().indexOf(trimmed);
  if (idx !== 0) return term;

  return (
    <>
      <span className="suggestion-typed">{term.slice(0, trimmed.length)}</span>
      <strong>{term.slice(trimmed.length)}</strong>
    </>
  );
}

export const SearchSuggestions: React.FC<SearchSuggestionsProps> = ({
  suggestions,
  highlightedIndex,
  query,
  onSelect,
  onRemoveRecent,
  onClearRecents,
  onHighlight,
}) => {
  if (suggestions.length === 0) return null;

  const hasRecents = suggestions.some((s) => s.source === 'recent');

  return (
    <div className="suggestion-panel" role="listbox" aria-label="Search suggestions">
      {suggestions.map((s, i) => (
        <div
          key={`${s.source}-${s.term}`}
          role="option"
          aria-selected={i === highlightedIndex}
          className={`suggestion-row ${i === highlightedIndex ? 'highlighted' : ''}`}
          // onMouseDown fires before the input's blur, so the click is not lost.
          onMouseDown={(e) => {
            e.preventDefault();
            onSelect(s.term);
          }}
          onMouseEnter={() => onHighlight(i)}
        >
          {s.source === 'recent' ? (
            <Clock size={15} className="suggestion-icon" />
          ) : (
            <Search size={15} className="suggestion-icon" />
          )}

          <span className="suggestion-term">{renderTerm(s.term, query)}</span>

          {s.source === 'recent' ? (
            <button
              className="suggestion-remove"
              title={`Remove "${s.term}" from recent searches`}
              aria-label={`Remove ${s.term} from recent searches`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRemoveRecent(s.term);
              }}
            >
              <X size={13} />
            </button>
          ) : (
            <TrendingUp size={13} className="suggestion-trend" />
          )}
        </div>
      ))}

      {hasRecents && (
        <button
          className="suggestion-clear-all"
          onMouseDown={(e) => {
            e.preventDefault();
            onClearRecents();
          }}
        >
          Clear recent searches
        </button>
      )}
    </div>
  );
};
