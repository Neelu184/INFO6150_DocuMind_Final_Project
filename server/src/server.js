const app = require('./app');
const connectDB = require('./config/db');
const ai = require('./services/ai.service');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(PORT, () => {
    console.log(`✔ DocuMind API running on http://localhost:${PORT}`);
    console.log(`✔ Swagger docs:        http://localhost:${PORT}/docs`);
    console.log(ai.isConfigured() ? '✔ Gemini AI configured' : '⚠ GEMINI_API_KEY not set – AI chat disabled, basic extraction only');
  }))
  .catch((err) => {
    console.error('✖ Could not connect to MongoDB:', err.message);
    console.error('  Is MongoDB running? (Windows: start the "MongoDB Server" service, or check MONGODB_URI in server/.env)');
    process.exit(1);
  });
