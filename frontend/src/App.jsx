import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import FAQUpload from './components/FAQUpload';
import SearchBox from './components/SearchBox';
import ResultsList from './components/ResultsList';

const API_URL = 'http://localhost:5050/api';

function App() {
  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [resultMeta, setResultMeta] = useState(null);
  const [faqSummary, setFaqSummary] = useState({
    totalFaqs: 0,
    topCategory: null,
    lastUpdated: null,
    suggestions: [],
  });

  const fetchSummary = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/faq/summary`);
      const data = await response.json();
      if (data.success) {
        setFaqSummary({
          totalFaqs: data.data.totalFaqs || 0,
          topCategory: data.data.topCategory || null,
          lastUpdated: data.data.lastUpdated || null,
          suggestions: data.data.suggestions || [],
        });
      }
    } catch (error) {
      console.error('Failed to load FAQ summary:', error);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const lastQuestion = faqSummary.suggestions?.[0];

  const formattedLastUpdated = useMemo(() => {
    if (!faqSummary.lastUpdated) return 'No entries yet';
    const date = new Date(faqSummary.lastUpdated);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [faqSummary.lastUpdated]);

  const truncatedQuestion = lastQuestion?.question
    ? (lastQuestion.question.length > 32
        ? `${lastQuestion.question.slice(0, 32)}…`
        : lastQuestion.question)
    : 'Add your first FAQ to get started';

  return (
    <div className="app">
      <header className="app-header">
        <div className="hero-badge">⚡ Cosdata + Local Embeddings</div>
        <h1>Smart FAQ Assistant</h1>
        <p>AI-powered answers with marketplace-grade UX. Upload FAQs, search semantically, and share instant suggestions.</p>

        <div className="hero-stats">
          <div className="stat-card">
            <span className="stat-label">FAQs indexed</span>
            <span className="stat-value">{faqSummary.totalFaqs}</span>
            <span className="stat-helper">Across all categories</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Top category</span>
            <span className="stat-value">{faqSummary.topCategory?.label || 'No data yet'}</span>
            <span className="stat-helper">
              {faqSummary.topCategory?.count
                ? `${faqSummary.topCategory.count} articles`
                : 'Add FAQs to see trends'}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Last update</span>
            <span className="stat-value">{formattedLastUpdated}</span>
            <span className="stat-helper">{truncatedQuestion}</span>
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="upload-section">
          <FAQUpload onFaqAdded={fetchSummary} />
        </div>

        <div className="search-section">
          <SearchBox 
            setSearchResults={setSearchResults}
            setIsLoading={setIsLoading}
            setSearchMeta={setResultMeta}
            defaultSuggestions={faqSummary.suggestions}
          />
          <ResultsList 
            results={searchResults}
            isLoading={isLoading}
            meta={resultMeta}
          />
        </div>
      </main>

      <footer className="app-footer">
        <p>Built for Cosdata Hackathon 2025</p>
      </footer>
    </div>
  );
}

export default App;
