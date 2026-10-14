/**
 * Prediction-market endpoint probe — registers a throwaway wallet, then
 * exercises the mobile prediction endpoints and prints the raw output.
 *
 *   $env:EXPO_PUBLIC_API_BASE_URL="https://api-development-build.otakufinance.trade"
 *   bun scripts/probe-backend-prediction.ts
 */
import { ed25519 } from '@noble/curves/ed25519.js';
import bs58 from 'bs58';

const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api-development-build.otakufinance.trade';

type ChallengeRequest = { publicKey: string };

type AuthProof = { publicKey: string; signature: string; nonce: string };

type QuoteRequest = { wallet: string; marketId: string; side: string; amountUsdc: string };

type ChallengeEnvelope = { challenge?: { nonce?: string; message?: string } };

type RegisterEnvelope = { accessToken?: string };

type MarketSummary = {
  marketId?: string;
  title?: string;
  yesPrice?: string;
  noPrice?: string;
  volumeUsdc?: string;
  category?: string;
};

type MarketsEnvelope = { data?: { items?: MarketSummary[] } };

type RequestHeaders = { Accept: string; 'Content-Type': string; Authorization?: string };

async function postJson(
  path: string,
  body: ChallengeRequest | AuthProof | QuoteRequest,
  token?: string
): Promise<{ status: number; text: string }> {
  const headers: RequestHeaders = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (token !== undefined) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  return { status: response.status, text: await response.text() };
}

async function getAuthed(path: string, token: string): Promise<{ status: number; text: string }> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });

  return { status: response.status, text: await response.text() };
}

function newKeypair() {
  const privateKey = crypto.getRandomValues(new Uint8Array(32));

  return { privateKey, publicKeyBase58: bs58.encode(ed25519.getPublicKey(privateKey)) };
}

function sign(message: string, privateKey: Uint8Array): string {
  return bs58.encode(ed25519.sign(new TextEncoder().encode(message), privateKey));
}

async function register(): Promise<{ token: string; publicKey: string }> {
  const { privateKey, publicKeyBase58 } = newKeypair();
  const ch = await postJson('/api/v1/auth/challenge', { publicKey: publicKeyBase58 });

  if (ch.status !== 200) {
    throw new Error(`challenge HTTP ${ch.status}: ${ch.text}`);
  }

  // SAFETY: 200 challenge returns the backend envelope; fields validated below.
  const challenge = JSON.parse(ch.text) as ChallengeEnvelope;
  const nonce = challenge.challenge?.nonce;
  const message = challenge.challenge?.message;

  if (nonce === undefined || message === undefined) {
    throw new Error(`Unexpected challenge response: ${ch.text}`);
  }

  const reg = await postJson('/api/v1/wallet/register', {
    publicKey: publicKeyBase58,
    signature: sign(message, privateKey),
    nonce,
  });

  // SAFETY: register returns the auth envelope; accessToken validated below.
  const envelope = JSON.parse(reg.text) as RegisterEnvelope;

  if (reg.status !== 200 || envelope.accessToken === undefined) {
    throw new Error(`register HTTP ${reg.status}: ${reg.text}`);
  }

  return { token: envelope.accessToken, publicKey: publicKeyBase58 };
}

function pretty(text: string): string {
  // SAFETY: these endpoints return JSON; fall back to raw text if not.
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

async function main(): Promise<void> {
  console.log('base url:', BASE_URL);
  const { token, publicKey } = await register();
  console.log('session wallet:', publicKey);

  // --- GET /prediction-markets (list) ---
  const list = await getAuthed('/api/v1/prediction-markets', token);
  // SAFETY: list envelope; items read defensively below.
  const markets = JSON.parse(list.text) as MarketsEnvelope;
  const items = markets.data?.items ?? [];

  console.log(`\n===== GET /prediction-markets — HTTP ${list.status}, ${items.length} markets =====`);

  // Full output for the first market, then a compact table for the rest.
  if (items[0] !== undefined) {
    console.log('--- market[0] (full) ---');
    console.log(JSON.stringify(items[0], null, 2));
  }

  console.log('--- all markets (compact) ---');

  for (const item of items) {
    console.log(
      `  ${String(item.marketId)}  "${String(item.title).slice(0, 48)}"  yes=${String(item.yesPrice)} no=${String(item.noPrice)} vol=${String(item.volumeUsdc)} cat=${String(item.category)}`
    );
  }

  const marketId = items[0]?.marketId;

  // --- GET /prediction-markets/:marketId (detail) ---
  if (marketId !== undefined) {
    const detail = await getAuthed(`/api/v1/prediction-markets/${marketId}`, token);

    console.log(`\n===== GET /prediction-markets/${marketId} — HTTP ${detail.status} =====`);
    console.log(pretty(detail.text));
  }

  // --- GET /prediction-markets/positions?wallet=<session wallet> ---
  const positions = await getAuthed(`/api/v1/prediction-markets/positions?wallet=${publicKey}`, token);
  console.log(`\n===== GET /prediction-markets/positions — HTTP ${positions.status} =====`);
  console.log(pretty(positions.text));

  // --- POST /prediction-markets/orders/quote ---
  if (marketId !== undefined) {
    const quote = await postJson(
      '/api/v1/prediction-markets/orders/quote',
      { wallet: publicKey, marketId, side: 'yes', amountUsdc: '1' },
      token
    );

    console.log(`\n===== POST /prediction-markets/orders/quote — HTTP ${quote.status} =====`);
    console.log(pretty(quote.text));
  }
}

await main().catch((cause: unknown) => {
  console.error('\nprobe failed:', cause instanceof Error ? cause.message : String(cause));
  process.exitCode = 1;
});
