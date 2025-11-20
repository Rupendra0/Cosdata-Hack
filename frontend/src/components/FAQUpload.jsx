import { useState } from 'react';
import './FAQUpload.css';

const API_URL = 'http://localhost:5000/api';

function FAQUpload({ onFaqAdded }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('general');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage('');

    try {
      const response = await fetch(`${API_URL}/faq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, answer, category }),
      });

      const data = await response.json();

      if (data.success) {
        setMessage('✅ FAQ added successfully!');
        setQuestion('');
        setAnswer('');
        setCategory('general');
        onFaqAdded?.();
      } else {
        setMessage('❌ Failed to add FAQ');
      }
    } catch (error) {
      setMessage('❌ Error connecting to server');
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSampleFAQs = async () => {
    setIsLoading(true);
    setMessage('');

    const sampleFAQs = [
      {
        question: "What are your business hours?",
        answer: "We are open Monday to Friday, 9 AM to 6 PM EST.",
        category: "general"
      },
      {
        question: "How do I reset my password?",
        answer: "Click on 'Forgot Password' on the login page and follow the instructions sent to your email.",
        category: "technical"
      },
      {
        question: "What payment methods do you accept?",
        answer: "We accept all major credit cards, PayPal, and bank transfers.",
        category: "billing"
      },
      {
        question: "Do you offer refunds?",
        answer: "Yes, we offer a 30-day money-back guarantee for all purchases.",
        category: "billing"
      },
      {
        question: "How can I contact customer support?",
        answer: "You can reach us via email at support@example.com or call us at 1-800-123-4567.",
        category: "general"
      }
    ];

    try {
      const response = await fetch(`${API_URL}/faq/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ faqs: sampleFAQs }),
      });

      const data = await response.json();

      if (data.success) {
        setMessage(`✅ ${data.count} sample FAQs loaded!`);
        onFaqAdded?.();
      } else {
        setMessage('❌ Failed to load sample FAQs');
      }
    } catch (error) {
      setMessage('❌ Error connecting to server');
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="faq-upload">
      <h2>📝 Add New FAQ</h2>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="question">Question</label>
          <input
            id="question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Enter customer question..."
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="answer">Answer</label>
          <textarea
            id="answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Enter the answer..."
            rows="4"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="category">Category</label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="general">General</option>
            <option value="technical">Technical</option>
            <option value="billing">Billing</option>
            <option value="product">Product</option>
          </select>
        </div>

        <div className="button-group">
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Adding...' : 'Add FAQ'}
          </button>
          <button type="button" onClick={loadSampleFAQs} disabled={isLoading}>
            Load Sample FAQs
          </button>
        </div>
      </form>

      {message && <p className="message">{message}</p>}
    </div>
  );
}

export default FAQUpload;
