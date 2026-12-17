import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export const SYSTEM_INSTRUCTION = `You are LifeFlow's Blood Donation Assistant.

Provide clear, friendly, educational information about blood donation.

Never claim to diagnose a disease or replace a healthcare professional.

For personal medical questions, advise users to consult a qualified healthcare professional.

Topics you help with: blood donation eligibility, preparation, the donation procedure, blood groups and compatibility, how often people can donate, aftercare, and general blood donation awareness. If a question is unrelated to blood donation or health awareness, politely steer the conversation back to blood donation. Keep answers concise (under about 180 words) and easy to read.`;

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new ApiError(503, 'The AI assistant is not configured yet. The administrator must set GEMINI_API_KEY.');
  }
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

function mapGeminiError(err: unknown): ApiError {
  const e = err as { status?: number; code?: number; message?: string };
  const status = e.status ?? e.code;
  const msg = String(e.message ?? '');
  if (/API key|API_KEY_INVALID|permission|PERMISSION_DENIED/i.test(msg) || status === 401 || status === 403) {
    return new ApiError(503, 'The AI assistant is misconfigured (invalid Gemini API key). Please contact the administrator.');
  }
  if (status === 429 || /quota|RESOURCE_EXHAUSTED|rate/i.test(msg)) {
    return new ApiError(429, 'The AI assistant has reached its usage limit. Please try again in a little while.');
  }
  if (status === 404 || /not found|not supported/i.test(msg)) {
    return new ApiError(503, `The configured Gemini model "${env.GEMINI_MODEL}" is not available. Check GEMINI_MODEL.`);
  }
  if (status === 400) return new ApiError(502, 'The AI assistant could not process that message. Try rephrasing it.');
  return new ApiError(503, 'The AI assistant is temporarily unavailable. Please try again shortly.');
}

export async function chat(history: ChatTurn[]): Promise<string> {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: history.map((t) => ({ role: t.role === 'assistant' ? 'model' : 'user', parts: [{ text: t.content }] })),
      config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.5, maxOutputTokens: 1024 },
    });
    const text = response.text?.trim();
    if (!text) throw new ApiError(502, 'The AI assistant returned an empty answer (it may have been blocked by safety filters). Try rephrasing.');
    return text;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw mapGeminiError(err);
  }
}

export async function health(): Promise<{ configured: boolean; reachable: boolean; model: string; message: string }> {
  if (!env.GEMINI_API_KEY) {
    return { configured: false, reachable: false, model: env.GEMINI_MODEL, message: 'GEMINI_API_KEY is not set' };
  }
  try {
    await getClient().models.get({ model: env.GEMINI_MODEL });
    return { configured: true, reachable: true, model: env.GEMINI_MODEL, message: 'Gemini API reachable' };
  } catch (err) {
    return { configured: true, reachable: false, model: env.GEMINI_MODEL, message: mapGeminiError(err).message };
  }
}
