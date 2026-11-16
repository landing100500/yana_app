import OpenAI from 'openai';
import { ProxyAgent, fetch as undiciFetch } from 'undici';

const apiKey = process.env.API_GPT;

if (!apiKey) {
  throw new Error('Missing OpenAI API key');
}

/** HTTP(S) proxy for OpenAI egress (e.g. to bypass geo blocks). Prefer http://user:pass@host:port */
const proxyUrl =
  process.env.OPENAI_PROXY?.trim() ||
  process.env.HTTPS_PROXY?.trim() ||
  process.env.https_proxy?.trim() ||
  '';

const clientOptions: ConstructorParameters<typeof OpenAI>[0] = {
  apiKey,
  timeout: 30 * 60 * 1000, // 30 минут таймаут для больших файлов
  maxRetries: 3,
};

if (proxyUrl) {
  const agent = new ProxyAgent(proxyUrl);
  clientOptions.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    return undiciFetch(input as any, {
      ...(init as any),
      dispatcher: agent,
      // Long uploads/transcriptions
      headersTimeout: 30 * 60 * 1000,
      bodyTimeout: 30 * 60 * 1000,
    }) as unknown as Promise<Response>;
  }) as typeof fetch;
}

export const openai = new OpenAI(clientOptions);
