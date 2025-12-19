import './ResultsList.css';

const formatAnswer = (text = '') => {
  if (!text) return 'Answer not available';
  return text.length > 220 ? `${text.slice(0, 220)}…` : text;
};

function ResultsList({ results, isLoading, meta }) {
  if (isLoading) {
    return (
      <div className="results-list">
        <div className="loading-card">
          <span className="loader" aria-hidden="true" />
          <p>Searching the catalog…</p>
        </div>
      </div>
    );
  }

  const noStrongMatch = meta?.reason === 'NO_STRONG_MATCH';
  const errorMessage = meta?.error;
  const baseMessage = (() => {
    if (errorMessage) {
      return `We couldn't complete that search: ${errorMessage}`;
    }
    if (noStrongMatch) {
      const query = meta?.query ? `“${meta.query}”` : 'your search';
      return `No strong matches for ${query}. Try rephrasing or upload a new FAQ.`;
    }
    return 'Use the live suggestions above to pick a question or type your own.';
  })();

  if (!results || results.length === 0) {
    return (
      <div className="results-list empty">
        <p className="no-results">{baseMessage}</p>
        {noStrongMatch && (
          <p className="no-results-subtext">
            Checked {meta?.totalResults || 0} candidates, but none cleared the
            {' '}
            {meta?.effectiveThreshold ? `${(meta.effectiveThreshold * 100).toFixed(0)}%` : 'confidence'}
            {' '}confidence bar.
          </p>
        )}
      </div>
    );
  }

  const subtitle = meta?.appliedFilter && meta?.effectiveThreshold
    ? `Showing ${results.length} answers above ${(meta.effectiveThreshold * 100).toFixed(0)}% confidence`
    : `Showing ${results.length} most relevant answers`;

  return (
    <div className="results-list">
      <div className="results-toolbar">
        <div>
          <p className="results-title">Search results</p>
          <p className="results-subtitle">{subtitle}</p>
        </div>
        <span className="chip">
          {meta?.droppedResults && meta.droppedResults > 0
            ? `Filtered ${meta.droppedResults} low scores`
            : 'Best match first'}
        </span>
      </div>

      <div className="results-grid">
        {results.map((result, index) => {
          const question = result.metadata?.question || 'Question not available';
          const answer = formatAnswer(result.metadata?.answer);
          const category = result.metadata?.category || 'General';
          const timestamp = result.metadata?.timestamp;
          const score = typeof result.score === 'number' ? `${(result.score * 100).toFixed(1)}% match` : null;

          return (
            <article key={result.id || `${question}-${index}`} className="result-card">
              <div className="result-card__header">
                <span className="rank-pill">#{index + 1}</span>
                <span className="chip">{category}</span>
              </div>
              <h4 className="result-question">{question}</h4>
              <p className="result-answer">{answer}</p>
              <div className="result-card__footer">
                {score && <span className="result-score">{score}</span>}
                {timestamp && (
                  <span className="result-updated">Updated {new Date(timestamp).toLocaleDateString()}</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default ResultsList;
