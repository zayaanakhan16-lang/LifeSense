export function extractNumbers(text: string): string[] {
  return (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((value) => value.replace(',', '.'));
}

export function numericGuardrail(original: string, rewritten: string): boolean {
  const before = extractNumbers(original).sort();
  const after = extractNumbers(rewritten).sort();
  if (before.length !== after.length) return false;
  return before.every((value, index) => value === after[index]);
}

export interface PolishOptions {
  apiKey?: string;
  fetcher?: typeof fetch;
  language?: string;
}

export async function polishMemo(original: string, options: PolishOptions = {}): Promise<string> {
  const key = options.apiKey ?? import.meta.env.VITE_GROQ_API_KEY;
  if (!key) return original;
  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await fetcher('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0,
        max_tokens: 220,
        messages: [
          {
            role: 'system',
            content:
              `You rewrite a hospital routing memo in ${options.language ?? 'English'}.\n` +
              'Rules: never change, add, remove or reorder any number, unit, facility name or capability.\n' +
              'Use only the facts present. Keep it under 80 words. No medical advice.',
          },
          { role: 'user', content: original },
        ],
      }),
    });
    if (!response.ok) return original;
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const rewritten = data.choices?.[0]?.message?.content?.trim();
    if (!rewritten) return original;
    return numericGuardrail(original, rewritten) ? rewritten : original;
  } catch {
    return original;
  }
}
