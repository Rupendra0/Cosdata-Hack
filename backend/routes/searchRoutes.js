import express from 'express';
import cosdataService from '../services/cosdataService.js';

const router = express.Router();

// Semantic search endpoint
router.post('/', async (req, res) => {
  try {
    const { query, topK = 5 } = req.body;

    if (!query) {
      return res.status(400).json({ 
        success: false, 
        error: 'Query is required' 
      });
    }

    // Search using Cosdata vector search
    const { results, diagnostics } = await cosdataService.searchFAQs(query, topK, {
      applyScoreFilter: true,
      minAbsoluteScore: 0.25,
      minRelativeScore: 0.4,
    });

    res.json({ 
      success: true, 
      data: results,
      diagnostics,
      query,
    });
  } catch (error) {
    console.error('Error searching FAQs:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to search FAQs' 
    });
  }
});

export default router;
