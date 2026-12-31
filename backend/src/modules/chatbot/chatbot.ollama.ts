import { Ollama } from 'ollama';

const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || 'llama3.2';
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';

const ollama = new Ollama({ host: OLLAMA_HOST });

export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const res = await ollama.embed({ model: EMBED_MODEL, input: text });
    return res.embeddings[0];
  } catch (err: any) {
    throw Object.assign(
      new Error(`Ollama embedding failed — is Ollama running? (${err.message})`),
      { statusCode: 503 }
    );
  }
}

export async function chatCompletion(
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[]
): Promise<string> {
  try {
    const res = await ollama.chat({ model: CHAT_MODEL, messages, stream: false });
    return res.message.content;
  } catch (err: any) {
    throw Object.assign(
      new Error(`Ollama chat failed — is Ollama running with ${CHAT_MODEL}? (${err.message})`),
      { statusCode: 503 }
    );
  }
}

export async function chatCompletionStream(
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[],
  onToken: (token: string) => void
): Promise<string> {
  try {
    const stream = await ollama.chat({ model: CHAT_MODEL, messages, stream: true });
    let full = '';
    for await (const chunk of stream) {
      const token = chunk.message.content;
      full += token;
      onToken(token);
    }
    return full;
  } catch (err: any) {
    throw Object.assign(
      new Error(`Ollama chat failed — is Ollama running with ${CHAT_MODEL}? (${err.message})`),
      { statusCode: 503 }
    );
  }
}
