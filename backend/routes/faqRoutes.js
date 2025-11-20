import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import cosdataService from '../services/cosdataService.js';

const router = express.Router();

// In-memory storage (replace with DB in production)
const faqs = [];

function buildSummary() {
  const totalFaqs = faqs.length;
  const sortedByDate = [...faqs].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const categoryCounts = faqs.reduce((acc, faq) => {
    const key = (faq.category || 'general').toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const [topCategoryName, topCategoryCount] = Object.entries(categoryCounts)
    .sort((a, b) => b[1] - a[1])[0] || [];

  const suggestions = sortedByDate.slice(0, 6).map((faq) => ({
    question: faq.question,
    category: faq.category,
    createdAt: faq.createdAt,
  }));

  return {
    totalFaqs,
    lastUpdated: sortedByDate[0]?.createdAt || null,
    topCategory: topCategoryName
      ? {
          name: topCategoryName,
          label: topCategoryName.charAt(0).toUpperCase() + topCategoryName.slice(1),
          count: topCategoryCount,
        }
      : null,
    suggestions,
  };
}

// Get all FAQs
router.get('/', (req, res) => {
  res.json({ success: true, data: faqs });
});

// FAQ summary for dashboard widgets
router.get('/summary', (req, res) => {
  try {
    res.json({ success: true, data: buildSummary() });
  } catch (error) {
    console.error('Error building FAQ summary:', error.message);
    res.status(500).json({ success: false, error: 'Failed to load summary' });
  }
});

// Add new FAQ
router.post('/', async (req, res) => {
  try {
    const { question, answer, category } = req.body;

    if (!question || !answer) {
      return res.status(400).json({ 
        success: false, 
        error: 'Question and answer are required' 
      });
    }

    const faq = {
      id: uuidv4(),
      question,
      answer,
      category: category || 'general',
      createdAt: new Date().toISOString(),
    };

    // Add to in-memory storage
    faqs.push(faq);

    // Add to Cosdata vector database
    await cosdataService.addFAQ(
      faq.id,
      faq.question,
      faq.answer,
      { category: faq.category }
    );

    res.status(201).json({ success: true, data: faq });
  } catch (error) {
    console.error('Error adding FAQ:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to add FAQ' 
    });
  }
});

// Bulk upload FAQs
router.post('/bulk', async (req, res) => {
  try {
    const { faqs: faqList } = req.body;

    if (!Array.isArray(faqList)) {
      return res.status(400).json({ 
        success: false, 
        error: 'FAQs must be an array' 
      });
    }

    const addedFAQs = [];

    for (const faqData of faqList) {
      const faq = {
        id: uuidv4(),
        question: faqData.question,
        answer: faqData.answer,
        category: faqData.category || 'general',
        createdAt: new Date().toISOString(),
      };

      faqs.push(faq);
      await cosdataService.addFAQ(
        faq.id,
        faq.question,
        faq.answer,
        { category: faq.category }
      );
      addedFAQs.push(faq);
    }

    res.status(201).json({ 
      success: true, 
      data: addedFAQs,
      count: addedFAQs.length 
    });
  } catch (error) {
    console.error('Error bulk uploading FAQs:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to bulk upload FAQs' 
    });
  }
});

// Delete FAQ
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const index = faqs.findIndex(f => f.id === id);

    if (index === -1) {
      return res.status(404).json({ 
        success: false, 
        error: 'FAQ not found' 
      });
    }

    faqs.splice(index, 1);
    await cosdataService.deleteFAQ(id);

    res.json({ success: true, message: 'FAQ deleted successfully' });
  } catch (error) {
    console.error('Error deleting FAQ:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete FAQ' 
    });
  }
});

export default router;
