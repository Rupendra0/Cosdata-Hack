# Smart FAQ Assistant - Cosdata Hackathon 2025

## Project Overview
AI-powered FAQ search system using Cosdata OSS vector database for semantic search capabilities.

## Tech Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Vector Search: Cosdata OSS
- Database: In-memory (expandable to PostgreSQL)

## Project Structure
- `/backend` - Express API server with Cosdata integration
- `/frontend` - React + Vite UI application

## Development Commands

### Backend
```bash
cd backend
npm run dev  # Start with nodemon
```

### Frontend
```bash
cd frontend
npm run dev  # Start Vite dev server
```

## Key Features
- Add FAQs individually or in bulk
- Semantic search using vector similarity
- Categorized FAQ organization
- Real-time search results with similarity scores

## Development Status
- [x] Project structure created
- [x] Backend scaffolded
- [x] Frontend scaffolded
- [x] Core features implemented
- [ ] Cosdata integration (needs real embedding model)
- [ ] Testing and deployment
