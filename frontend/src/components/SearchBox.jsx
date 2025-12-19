import { useCallback, useEffect, useMemo, useState } from 'react';
import './SearchBox.css';

const API_URL = 'http://localhost:5050/api';
const MIN_SUGGEST_LENGTH = 2;
const SUGGESTION_DEBOUNCE = 250;

function SearchBox({ setSearchResults, setIsLoading, defaultSuggestions = [], setSearchMeta = () => {} }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);

  const dedupeResults = useCallback((items = []) => {
    const seen = new Set();
    return items.filter((item) => {
      const key = item?.metadata?.question?.trim().toLowerCase();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, []);

  const executeSearch = useCallback(async (searchTerm) => {
    const trimmed = searchTerm?.trim();
    if (!trimmed) {
      setSearchMeta(null);
      return;
    }

    setIsLoading(true);
    setSearchMeta(null);

    try {
      const response = await fetch(`${API_URL}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, topK: 8 }),
      });

      const data = await response.json();

      if (data.success) {
        setSearchResults(dedupeResults(data.data));
        setSearchMeta(data.diagnostics || null);
      } else {
        setSearchResults([]);
        setSearchMeta({ error: data.error || 'Search failed' });
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
      setSearchMeta({ error: error.message || 'Search failed' });
    } finally {
      setIsLoading(false);
    }
  }, [dedupeResults, setIsLoading, setSearchResults, setSearchMeta]);

  const handleSearch = (event) => {
    event.preventDefault();
    executeSearch(query);
  };

  const handleRecommendationSelect = (item) => {
    if (!item?.question) return;
    setQuery(item.question);
    setSuggestions([]);
    setActiveSuggestion(-1);
    executeSearch(item.question);
  };

  const highlightMatch = (text) => {
    const keyword = query.trim();
    if (keyword.length < MIN_SUGGEST_LENGTH) {
      return text;
    }

    const lowerKeyword = keyword.toLowerCase();
    const lowerText = text.toLowerCase();
    const startIndex = lowerText.indexOf(lowerKeyword);

    if (startIndex === -1) {
      return text;
    }

    const endIndex = startIndex + keyword.length;
    return (
      <>
        {text.slice(0, startIndex)}
        <mark>{text.slice(startIndex, endIndex)}</mark>
        {text.slice(endIndex)}
      </>
    );
  };

  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length < MIN_SUGGEST_LENGTH) {
      setSuggestions([]);
      setActiveSuggestion(-1);
      setIsSuggesting(false);
      return;
    }

    setIsSuggesting(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `${API_URL}/suggestions?query=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        const data = await response.json();
        if (data.success) {
          setSuggestions(data.data || []);
          setActiveSuggestion(-1);
        } else {
          setSuggestions([]);
        }
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Suggestion error:', error);
        }
      } finally {
        setIsSuggesting(false);
      }
    }, SUGGESTION_DEBOUNCE);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  const recommendations = useMemo(() => (
    suggestions.length > 0 ? suggestions : defaultSuggestions
  ), [suggestions, defaultSuggestions]);

  const isDynamicRecommendations = suggestions.length > 0 && query.trim().length >= MIN_SUGGEST_LENGTH;

  const handleInputKeyDown = (event) => {
    if (!recommendations.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestion((prev) => (prev + 1) % recommendations.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSuggestion((prev) => (prev - 1 + recommendations.length) % recommendations.length);
    } else if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault();
      handleRecommendationSelect(recommendations[activeSuggestion]);
    }
  };

  return (
    <div className="search-box">
      <div className="search-box__header">
        <div>
          <p className="eyebrow">Instant Answers</p>
          <h2>Find help just like on Flipkart</h2>
          <p className="subtitle">Type a keyword and pick a suggested FAQ to auto-fill the search.</p>
        </div>
        <div className="trust-pill">⚡ Powered by Cosdata</div>
      </div>

      <form onSubmit={handleSearch} className="search-form">
        <div className="search-input-group">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search for delivery status, refunds, payments..."
          />
          <button type="submit">Search</button>
        </div>
      </form>

      <div className="recommendations-panel">
        <div className="recommendations-header">
          <div>
            <p className="recommendations-title">
              {isDynamicRecommendations ? `Matching questions for "${query}"` : 'Recent help topics'}
            </p>
            <p className="recommendations-subtitle">
              {isDynamicRecommendations ? 'Select a suggestion to auto-fill your query.' : 'Start with a recently added FAQ.'}
            </p>
          </div>
          {isSuggesting && <span className="chip chip--ghost">Updating...</span>}
        </div>

        {recommendations.length === 0 ? (
          <p className="recommendations-empty">Start typing to see live suggestions.</p>
        ) : (
          <ul className="recommendations-list">
            {recommendations.map((item, index) => (
              <li
                key={`${item.question}-${index}`}
                className={`recommendation-item ${index === activeSuggestion ? 'active' : ''}`}
                onMouseEnter={() => setActiveSuggestion(index)}
                onMouseLeave={() => setActiveSuggestion(-1)}
                onClick={() => handleRecommendationSelect(item)}
              >
                <div>
                  <p className="recommendation-question">{highlightMatch(item.question)}</p>
                  {item.category && (
                    <span className="chip">{item.category}</span>
                  )}
                </div>
                {typeof item.confidence === 'number' && (
                  <span className="recommendation-score">{Math.round(item.confidence * 100)}% match</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default SearchBox;
