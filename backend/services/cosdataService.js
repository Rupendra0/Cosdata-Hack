import { createClient } from 'cosdata-sdk';
import { HfInference } from '@huggingface/inference';
import dotenv from 'dotenv';

dotenv.config();

let localEmbeddingPipelinePromise = null;

async function getLocalEmbeddingPipeline(modelId) {
  if (!localEmbeddingPipelinePromise) {
    const { pipeline } = await import('@xenova/transformers');
    console.log('⬇️ Downloading local embedding model (one-time cache download)...');
    localEmbeddingPipelinePromise = pipeline('feature-extraction', modelId, {
      quantized: true,
    });
  }
  return localEmbeddingPipelinePromise;
}

const COSDATA_HOST = process.env.COSDATA_API_URL || 'http://localhost:8443';
console.log(`COSDATA_API_URL is : ${COSDATA_HOST}`);
const COSDATA_USERNAME = process.env.COSDATA_USERNAME || 'admin';
// Cosdata container can initialize with an empty admin key in non-interactive runs.
// Allow override via env, but default to empty to match local Docker behavior.
const COSDATA_PASSWORD = process.env.COSDATA_PASSWORD ?? '';
const HF_API_KEY = process.env.HUGGINGFACE_API_KEY;

// Initialize Hugging Face client (works without API key but has rate limits)
const hf = new HfInference(HF_API_KEY);

class CosdataService {
  constructor() {
    this.collectionName = 'faq_collection';
    this.indexName = 'faq_dense_index';
    this.embeddingModel = 'BAAI/bge-small-en-v1.5'; // Higher-quality, 384 dimensions
    this.localEmbeddingModel = 'Xenova/bge-small-en-v1.5';
    this.dimension = 384;
    this.client = null;
    this.collection = null;
    this.initialized = false;
    this.remoteEmbeddingsHealthy = Boolean(HF_API_KEY);

    console.log('🧠 Embedding stack configured -> remote:', this.embeddingModel, 'local fallback:', this.localEmbeddingModel);
    if (!HF_API_KEY) {
      console.warn('⚠️ HUGGINGFACE_API_KEY is not set. Remote embeddings are disabled until the key is provided.');
    }
    
    // In-memory vector store (fallback when Cosdata unavailable)
    this.vectorStore = [];
  }

  // Initialize Cosdata client and collection
  async initialize() {
    if (this.initialized) return;

    try {
      // Create Cosdata client
      this.client = createClient({
        host: COSDATA_HOST,
        username: COSDATA_USERNAME,
        password: COSDATA_PASSWORD,
        verifySSL: false
      });

      console.log('🔌 Connected to Cosdata at', COSDATA_HOST);

      // Try to get existing collection
      try {
        this.collection = await this.client.getCollection(this.collectionName);
        console.log('✅ Using existing collection:', this.collectionName);
      } catch (error) {
        // Collection doesn't exist, create it
        console.log('📦 Creating new collection:', this.collectionName);
        this.collection = await this.client.createCollection({
          name: this.collectionName,
          dimension: this.dimension,
          dense_vector: {
            enabled: true,
            dimension: this.dimension,
            auto_create_index: false
          }
        });

        // Create index
        await this.collection.createIndex({
          name: this.indexName,
          distance_metric: 'cosine',
          num_layers: 10,
          max_cache_size: 1000,
          ef_construction: 128,
          ef_search: 64,
          neighbors_count: 32,
          level_0_neighbors_count: 64
        });

        console.log('✅ Created index:', this.indexName);
      }

      this.initialized = true;
    } catch (error) {
      console.error('❌ Error initializing Cosdata:', error.message);
      console.error('Stack:', error.stack);
      console.log('⚡ Falling back to in-memory vector store');
      this.initialized = true;
    }
  }

  // Add FAQ to vector database
  async addFAQ(id, question, answer, metadata = {}) {
    try {
      await this.initialize();

      // Generate embedding
      const embedding = await this.generateEmbedding(question);

      // Try Cosdata first, fallback to in-memory
      if (this.collection) {
        const vector = {
          id,
          dense_values: embedding,
          document_id: id,
          metadata: {
            question,
            answer,
            ...metadata,
            timestamp: new Date().toISOString(),
          }
        };

        const txn = this.collection.transaction();
        await txn.upsert_vector(vector);
        await txn.commit();
      } else {
        // Fallback: Store in memory
        this.vectorStore.push({
          id,
          embedding,
          metadata: {
            question,
            answer,
            ...metadata,
            timestamp: new Date().toISOString(),
          }
        });
      }

      console.log('✅ Added FAQ:', id);
      return { success: true, id };
    } catch (error) {
      console.error('❌ Error adding FAQ:', error.message);
      throw error;
    }
  }

  // Search FAQs by semantic similarity
  async searchFAQs(query, topK = 5, options = {}) {
    const {
      applyScoreFilter = false,
      minAbsoluteScore = 0.25,
      minRelativeScore = 0.4,
    } = options;

    try {
      await this.initialize();

      const embedding = await this.generateEmbedding(query);
      const diagnostics = {
        query,
        totalResults: 0,
        filteredResults: 0,
        droppedResults: 0,
        appliedFilter: applyScoreFilter,
        minAbsoluteScore,
        minRelativeScore,
      };

      // Try Cosdata first, fallback to in-memory
      if (this.collection) {
        const rawResults = await this.collection.getSearch().dense({
          query_vector: embedding,
          top_k: topK,
          return_raw_text: true,
          include_metadata: true
        });

        const normalized = Array.isArray(rawResults?.results)
          ? rawResults.results
          : Array.isArray(rawResults)
            ? rawResults
            : [];

        if (!Array.isArray(rawResults)) {
          console.debug('Cosdata raw search payload:', rawResults);
        }

        // Ensure metadata/text are present; fetch from vectors API when missing
        const enriched = await this.attachMetadata(normalized);

        diagnostics.totalResults = enriched.length;

        const { results: filteredResults, stats } = applyScoreFilter
          ? this.applyScoreThreshold(enriched, minAbsoluteScore, minRelativeScore)
          : { results: enriched, stats: { filteredResults: enriched.length, droppedResults: 0, topScore: enriched[0]?.score ?? null, effectiveThreshold: minAbsoluteScore, reason: null } };

        diagnostics.filteredResults = stats.filteredResults;
        diagnostics.droppedResults = stats.droppedResults;
        diagnostics.topScore = stats.topScore ?? null;
        diagnostics.effectiveThreshold = stats.effectiveThreshold ?? null;
        diagnostics.reason = stats.reason || null;

        console.log(`🔍 Search completed: ${filteredResults.length} results`);
        return { results: filteredResults, diagnostics };
      } else {
        // Fallback: In-memory search
        const results = this.vectorStore.map(item => {
          const similarity = this.cosineSimilarity(embedding, item.embedding);
          return {
            ...item,
            score: similarity
          };
        });

        const topResults = results
          .sort((a, b) => b.score - a.score)
          .slice(0, topK);

        diagnostics.totalResults = topResults.length;

        const { results: filteredResults, stats } = applyScoreFilter
          ? this.applyScoreThreshold(topResults, minAbsoluteScore, minRelativeScore)
          : { results: topResults, stats: { filteredResults: topResults.length, droppedResults: 0, topScore: topResults[0]?.score ?? null, effectiveThreshold: minAbsoluteScore, reason: null } };

        diagnostics.filteredResults = stats.filteredResults;
        diagnostics.droppedResults = stats.droppedResults;
        diagnostics.topScore = stats.topScore ?? null;
        diagnostics.effectiveThreshold = stats.effectiveThreshold ?? null;
        diagnostics.reason = stats.reason || null;

        console.log(`🔍 Search completed: ${filteredResults.length} results`);
        return { results: filteredResults, diagnostics };
      }
    } catch (error) {
      console.error('❌ Error searching FAQs:', error.message);
      throw error;
    }
  }

  applyScoreThreshold(results = [], minAbsoluteScore, minRelativeScore) {
    if (!Array.isArray(results) || results.length === 0) {
      return {
        results: [],
        stats: {
          filteredResults: 0,
          droppedResults: 0,
          topScore: null,
          effectiveThreshold: minAbsoluteScore,
          reason: null,
        },
      };
    }

    const topScore = typeof results[0]?.score === 'number' ? results[0].score : null;
    const relativeThreshold = topScore !== null ? topScore * minRelativeScore : 0;
    const effectiveThreshold = Math.max(minAbsoluteScore, relativeThreshold || 0);

    const filteredResults = results.filter((result) => {
      const score = typeof result.score === 'number' ? result.score : 0;
      return score >= effectiveThreshold;
    });

    return {
      results: filteredResults,
      stats: {
        filteredResults: filteredResults.length,
        droppedResults: results.length - filteredResults.length,
        topScore,
        effectiveThreshold,
        reason: filteredResults.length === 0 && results.length > 0 ? 'NO_STRONG_MATCH' : null,
      },
    };
  }

  // Helper: Calculate cosine similarity
  cosineSimilarity(vec1, vec2) {
    const dotProduct = vec1.reduce((sum, val, i) => sum + val * vec2[i], 0);
    const mag1 = Math.sqrt(vec1.reduce((sum, val) => sum + val * val, 0));
    const mag2 = Math.sqrt(vec2.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (mag1 * mag2);
  }

  // Generate embedding using Hugging Face API with local fallback
  async generateEmbedding(text) {
    if (HF_API_KEY && this.remoteEmbeddingsHealthy) {
      try {
        const result = await hf.featureExtraction({
          model: this.embeddingModel,
          inputs: text,
        });

        const normalized = this.normalizeEmbeddingOutput(result);
        if (normalized?.length) {
          console.log(`✅ Generated embedding via Hugging Face Inference API (${this.embeddingModel})`);
          return normalized;
        }
      } catch (error) {
        console.error('Error generating embedding via Hugging Face:', error.message);
        if (error?.httpResponse) {
          console.error('HF response details:', error.httpResponse);
        }
        this.remoteEmbeddingsHealthy = false;
        console.warn('⚠️ Disabling remote embeddings for this session. Falling back to local model.');
      }
    }

    return this.generateLocalEmbedding(text);
  }

  async generateLocalEmbedding(text) {
    try {
      const embedder = await getLocalEmbeddingPipeline(this.localEmbeddingModel);
      const output = await embedder(text, { pooling: 'mean', normalize: true });
      console.log(`✅ Generated embedding locally via transformers.js (${this.localEmbeddingModel})`);
      return Array.from(output.data);
    } catch (error) {
      console.error('Local embedding fallback failed:', error.message);
      console.warn('⚠️ Using mock embedding as last resort');
      return Array(this.dimension).fill(0).map(() => Math.random());
    }
  }

  normalizeEmbeddingOutput(raw) {
    if (!raw) return null;

    if (Array.isArray(raw)) {
      // If shape is [batch, tokens, dims]
      if (Array.isArray(raw[0]) && Array.isArray(raw[0][0])) {
        return this.meanPool(raw[0]);
      }

      // If shape is [tokens, dims]
      if (Array.isArray(raw[0]) && typeof raw[0][0] === 'number') {
        return this.meanPool(raw);
      }

      // Already a 1-D array
      if (raw.every((value) => typeof value === 'number')) {
        return raw;
      }
    }

    if (raw && typeof raw === 'object' && Array.isArray(raw.data)) {
      return raw.data;
    }

    if (raw && raw.data?.data) {
      return Array.from(raw.data.data);
    }

    return null;
  }

  meanPool(vectors = []) {
    if (!Array.isArray(vectors) || vectors.length === 0) {
      return [];
    }

    const dim = vectors[0]?.length || this.dimension;
    const sum = new Array(dim).fill(0);

    vectors.forEach((vec) => {
      if (!Array.isArray(vec)) return;
      for (let i = 0; i < dim; i += 1) {
        sum[i] += vec[i] ?? 0;
      }
    });

    return sum.map((value) => value / vectors.length);
  }

  async attachMetadata(results = []) {
    if (!this.collection || !results.length || !this.collection.getVectors) {
      return results;
    }

    const vectorsApi = this.collection.getVectors();
    const enriched = await Promise.all(results.map(async (result) => {
      const vectorId = result.id || result.document_id;
      if (!vectorId) {
        return result;
      }

      const hasMetadata = result.metadata && Object.keys(result.metadata).length > 0;
      const hasText = result.text || result.raw_text;
      if (hasMetadata && hasText) {
        return {
          ...result,
          metadata: result.metadata,
          text: result.text || result.raw_text,
        };
      }

      try {
        const vectorData = await vectorsApi.get(vectorId);
        return {
          ...result,
          metadata: vectorData?.metadata || result.metadata || {},
          text: vectorData?.text ?? vectorData?.raw_text ?? result.text ?? null,
        };
      } catch (error) {
        console.warn(`⚠️ Failed to hydrate metadata for vector ${vectorId}:`, error.message);
        return result;
      }
    }));

    return enriched;
  }

  // Delete FAQ
  async deleteFAQ(id) {
    try {
      await this.initialize();

      if (this.collection) {
        const txn = this.collection.transaction();
        await txn.delete_vector(id);
        await txn.commit();
      } else {
        const index = this.vectorStore.findIndex(item => item.id === id);
        if (index !== -1) {
          this.vectorStore.splice(index, 1);
        }
      }

      console.log('🗑️ Deleted FAQ:', id);
      return { success: true };
    } catch (error) {
      console.error('❌ Error deleting FAQ:', error.message);
      throw error;
    }
  }
}

export default new CosdataService();
