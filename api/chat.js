// api/chat.js - Serverless endpoint for Gemini Chat with intelligent multi-model fallback
import { GoogleGenAI } from '@google/genai';

// Working, fast Gemini models cascade (live GA models only — zero 404 lag)
const GEMINI_MODELS_CASCADE = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-flash-latest'
];

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'OK',
      service: 'T2OS Booking Assistant API'
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { contents, systemInstruction, tools } = req.body || {};
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.VITE_GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: 'missing_api_key',
        message: 'Service temporarily unavailable'
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const modelsToTry = [...GEMINI_MODELS_CASCADE];
    let lastError = null;
    let generateResponse = null;

    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      try {
        generateResponse = await Promise.race([
          ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction,
              tools: tools && tools.length > 0 ? tools : undefined
            }
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('MODEL_TIMEOUT')), 9000))
        ]);
        break;
      } catch (modelErr) {
        console.warn(`[Vercel Serverless Chat] Model ${model} failed:`, modelErr?.message || modelErr);
        lastError = modelErr;
      }
    }

    if (!generateResponse) {
      return res.status(502).json({
        success: false,
        error: 'assistant_busy',
        message: lastError?.message || 'Service busy'
      });
    }

    return res.status(200).json({
      success: true,
      text: generateResponse.text || '',
      content: generateResponse.candidates?.[0]?.content
    });
  } catch (error) {
    console.error('Serverless Chat API error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal Server Error'
    });
  }
}
