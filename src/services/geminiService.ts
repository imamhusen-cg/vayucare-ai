import type { UserProfile, AQIData, GuidanceResponse } from '../types';

export async function fetchGuidance(
  profile: UserProfile,
  aqiData: AQIData,
  signal?: AbortSignal
): Promise<GuidanceResponse> {
  const response = await fetch('/api/gemini/guidance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, aqiData }),
    signal,
  });
  if (!response.ok) throw new Error(`Guidance API error: ${response.status}`);
  return response.json();
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function sendChatMessage(
  question: string,
  profile: UserProfile,
  aqiData: AQIData,
  signal?: AbortSignal,
  history: ChatHistoryTurn[] = []
): Promise<{ reply: string; followUps?: string[]; source?: string }> {
  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      profile,
      aqiData,
      history: history.slice(-4),
    }),
    signal,
  });
  if (!response.ok) throw new Error('Chat error');
  const data = await response.json();
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
  if (!reply) throw new Error('Empty chat reply');

  return {
    reply,
    followUps: Array.isArray(data.suggestedFollowUps) ? data.suggestedFollowUps : undefined,
    ...(typeof data.source === 'string' && data.source ? { source: data.source } : {}),
  };
}

export async function generateAdvisory(
  profile: UserProfile,
  aqiData: AQIData,
  audience: 'rwa' | 'family' | 'school' = 'rwa',
  language: 'en' | 'hi' = 'en',
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch('/api/gemini/advisory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, aqiData, audience, language }),
    signal,
  });
  if (!response.ok) throw new Error('Advisory error');
  const data = await response.json();
  return data.advisory;
}
