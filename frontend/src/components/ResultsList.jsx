import './ResultsList.css';

const formatAnswer = (text = '') => {
  if (!text) return 'Answer not available';
  return text.length > 220 ? `${text.slice(0, 220)}…` : text;
};

function ResultsList({ results, isLoading }) {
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

  if (!results || results.length === 0) {
    return (
      <div className="results-list empty">
        <p className="no-results">Use the live suggestions above to pick a question or type your own.</p>
      </div>
    );
  }

  return (
    <div className="results-list">
      <div className="results-toolbar">
        <div>
          <p className="results-title">Search results</p>
          <p className="results-subtitle">Showing {results.length} most relevant answers</p>
        </div>
        <span className="chip">Best match first</span>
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
