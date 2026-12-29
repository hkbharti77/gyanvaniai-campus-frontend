import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {'User-Agent': 'aistudio-build'},
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok'});
  });

  app.post('/api/chat', async (req, res) => {
    const {message, history, campusContext} = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({error: 'Message is required.'});
      return;
    }

    try {
      const ai = getAiClient();
      const systemInstruction = [
        'You are the GyanVaniAI Campus operations assistant helping university deans, registrars, counselors, and finance administrators.',
        'Provide concise, structured, factual answers tailored to education management.',
        'Use plain, clear business English. When referencing campus figures, cite only numbers from the provided campus context.',
        'Never invent student records or financial transactions outside the provided context.',
        campusContext ? `\nCurrent Campus Context:\n${JSON.stringify(campusContext)}` : '',
      ].join('\n');

      const priorSteps = Array.isArray(history)
        ? history
            .slice(-10)
            .filter(
              (item: unknown): item is {role: 'user' | 'assistant'; content: string} =>
                Boolean(
                  item &&
                    typeof item === 'object' &&
                    'role' in item &&
                    'content' in item &&
                    typeof (item as {content: unknown}).content === 'string' &&
                    ((item as {role: unknown}).role === 'user' || (item as {role: unknown}).role === 'assistant'),
                ),
            )
            .map((item) =>
              item.role === 'user'
                ? {
                    type: 'user_input' as const,
                    content: [{type: 'text' as const, text: item.content}],
                  }
                : {
                    type: 'model_output' as const,
                    content: [{type: 'text' as const, text: item.content}],
                  },
            )
        : [];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          ...priorSteps,
          {
            type: 'user_input',
            content: [{type: 'text', text: message.trim()}],
          },
        ],
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({error: 'No text response returned from the model.'});
        return;
      }

      res.json({reply});
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unable to process assistant request.';
      const status = errorMessage.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({error: errorMessage});
    }
  });

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GyanVaniAI Campus server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
