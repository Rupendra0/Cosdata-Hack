import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import faqRoutes from './routes/faqRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import suggestionRoutes from './routes/suggestionRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/faq', faqRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/suggestions', suggestionRoutes);

// Health check
app.get("/" , (req ,res) =>{
  res.json({message: "Welsome to server" , serverstatus : "Running"});
})
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'FAQ Assistant API is running' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
});
