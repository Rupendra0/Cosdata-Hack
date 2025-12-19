import express from 'express';
import cosdataService from '../services/cosdataService.js';

const router = express.Router();
const MIN_QUERY_LENGTH = 2;
const MAX_LIMIT = 10;

router.get('/', async (req, res) => {
  try {
    const rawQuery = req.query.query?.trim() || '';
    const limit = Math.min(Number(req.query.limit) || 6, MAX_LIMIT);

    if (rawQuery.length < MIN_QUERY_LENGTH) {
      return res.json({ success: true, data: [] });
    }

    const { results: matches } = await cosdataService.searchFAQs(rawQuery, limit * 2, {
      applyScoreFilter: true,
      minAbsoluteScore: 0.45,
      minRelativeScore: 0.6,
    });

    const seen = new Set();
    const suggestions = [];

    matches.forEach((item) => {
      const question = item?.metadata?.question?.trim();
      if (!question) return;
      const key = question.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      suggestions.push({
        question,
        category: item?.metadata?.category || 'General',
        confidence: item?.score ?? null,
      });
    });

    res.json({ success: true, data: suggestions.slice(0, limit) });
  } catch (error) {
    console.error('Error fetching suggestions:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch suggestions' });
  }
});

export default router;
