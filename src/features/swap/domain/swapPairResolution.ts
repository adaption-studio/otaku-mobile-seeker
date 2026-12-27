import type { ImageProps } from 'expo-image';

import type { SwapInitialParams, SwapToken } from './swapTypes';

const BASE58_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u;

export interface CachedExternalTokenInfo {
  readonly name?: string;
  readonly ticker?: string;
  readonly icon?: ImageProps['source'];
  readonly iconUrl?: string;
  readonly priceUsd?: number;
}

export interface TokenLookupSpec {
  readonly tokenOrSymbol?: string;
  readonly mint?: string;
  readonly symbol?: string;
  readonly name?: string;
  readonly iconUrl?: string;
  readonly priceUsd?: string;
}

export interface ResolveSwapPairDependencies {
  readonly tokens: readonly SwapToken[];
  readonly solFallback: SwapToken;
  readonly usdcFallback: SwapToken;
  readonly genericIcon: ImageProps['source'];
  readonly getKnownToken?: (mint: string) => SwapToken | null;
  readonly getCachedDetails?: (mint: string) => CachedExternalTokenInfo | undefined;
  readonly getCachedDecimals?: (mint: string) => number | undefined;
}

export function mintOf(token: SwapToken): string {
  return token.mint ?? token.id;
}

export function stripLeadingDollar(raw: string): string {
  return raw.trim().replace(/^\$/u, '');
}

export function isValidSolanaMint(candidate: string | undefined): candidate is string {
  return candidate !== undefined && BASE58_MINT_PATTERN.test(candidate.trim());
}

export function safeHttpsIcon(rawUrl: string | undefined): { readonly uri: string } | null {
  if (!rawUrl) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl.trim());

    return parsed.protocol === 'https:' ? { uri: parsed.toString() } : null;
  } catch {
    return null;
  }
}

function parsePositiveUsd(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }

  const parsed = Number(raw);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function formatDisplayTicker(symbol: string | undefined, mint: string): string {
  const clean = symbol ? stripLeadingDollar(symbol) : '';

  if (clean.length > 0) {
    return `$${clean}`;
  }

  return `$${mint.slice(0, 4).toUpperCase()}`;
}

export function resolveTokenCandidate(
  spec: TokenLookupSpec,
  deps: ResolveSwapPairDependencies,
): SwapToken | undefined {
  const candidateMint = spec.mint?.trim();
  const rawKey = (spec.symbol ?? spec.tokenOrSymbol)?.trim();
  const normalizedSymbol = rawKey ? stripLeadingDollar(rawKey).toLowerCase() : '';

  if (candidateMint) {
    const byMint = deps.tokens.find(
      (token) =>
        mintOf(token) === candidateMint ||
        token.id === candidateMint ||
        mintOf(token).toLowerCase() === candidateMint.toLowerCase(),
    );

    if (byMint !== undefined) {
      const iconOverride = safeHttpsIcon(spec.iconUrl);
      const priceOverride = parsePositiveUsd(spec.priceUsd);

      return {
        ...byMint,
        name:
          byMint.name.startsWith('Token ') && spec.name && spec.name.trim().length > 0
            ? spec.name.trim()
            : byMint.name,
        ticker:
          spec.symbol && spec.symbol.trim().length > 0 && byMint.name.startsWith('Token ')
            ? formatDisplayTicker(spec.symbol, candidateMint)
            : byMint.ticker,
        icon:
          byMint.icon === deps.genericIcon && iconOverride !== null ? iconOverride : byMint.icon,
        priceUsd: byMint.priceUsd > 0 ? byMint.priceUsd : (priceOverride ?? byMint.priceUsd),
      };
    }
  }

  if (rawKey && normalizedSymbol.length > 0) {
    const bySymbolOrId = deps.tokens.find(
      (token) =>
        stripLeadingDollar(token.ticker).toLowerCase() === normalizedSymbol ||
        token.id.toLowerCase() === rawKey.toLowerCase() ||
        mintOf(token).toLowerCase() === rawKey.toLowerCase(),
    );

    if (bySymbolOrId !== undefined) {
      return bySymbolOrId;
    }
  }

  const externalMint = isValidSolanaMint(candidateMint)
    ? candidateMint.trim()
    : isValidSolanaMint(rawKey)
      ? rawKey.trim()
      : null;

  if (externalMint === null) {
    return undefined;
  }

  const knownToken = deps.getKnownToken?.(externalMint) ?? null;

  if (knownToken !== null) {
    return {
      ...knownToken,
      priceUsd: parsePositiveUsd(spec.priceUsd) ?? knownToken.priceUsd,
    };
  }

  const cachedDetails = deps.getCachedDetails?.(externalMint);

  const resolvedIcon =
    safeHttpsIcon(spec.iconUrl) ??
    safeHttpsIcon(cachedDetails?.iconUrl) ??
    cachedDetails?.icon ??
    deps.genericIcon;

  const resolvedPrice = parsePositiveUsd(spec.priceUsd) ?? cachedDetails?.priceUsd ?? 0;

  const resolvedName =
    spec.name?.trim() ||
    cachedDetails?.name ||
    `Token ${externalMint.slice(0, 4)}…${externalMint.slice(-4)}`;

  const resolvedTicker = formatDisplayTicker(
    spec.symbol ?? cachedDetails?.ticker ?? spec.tokenOrSymbol,
    externalMint,
  );

  return {
    id: externalMint,
    name: resolvedName,
    ticker: resolvedTicker,
    icon: resolvedIcon,
    priceUsd: resolvedPrice,
    balance: 0,
    mint: externalMint,
    decimals: deps.getCachedDecimals?.(externalMint),
  };
}

export interface ResolvedInitialSwapPair {
  readonly defaultInput: SwapToken;
  readonly defaultOutput: SwapToken;
}

export function resolveInitialSwapPair(
  params: SwapInitialParams,
  deps: ResolveSwapPairDependencies,
): ResolvedInitialSwapPair {
  const hasExplicitOutput = Boolean(
    params.outputMint || params.outputToken || params.outputSymbol,
  );

  const resolvedInput =
    resolveTokenCandidate(
      {
        tokenOrSymbol: params.inputToken,
        mint: params.inputMint,
        symbol: params.inputSymbol,
        name: params.inputName,
        iconUrl: params.inputIconUrl,
        priceUsd: params.inputPriceUsd,
      },
      deps,
    ) ?? deps.solFallback;

  if (hasExplicitOutput) {
    const resolvedOutput = resolveTokenCandidate(
      {
        tokenOrSymbol: params.outputToken,
        mint: params.outputMint,
        symbol: params.outputSymbol,
        name: params.outputName,
        iconUrl: params.outputIconUrl,
        priceUsd: params.outputPriceUsd,
      },
      deps,
    );

    if (resolvedOutput !== undefined) {
      if (mintOf(resolvedOutput) === mintOf(resolvedInput)) {
        const alternate =
          mintOf(resolvedInput) === mintOf(deps.usdcFallback)
            ? deps.solFallback
            : deps.usdcFallback;

        return { defaultInput: resolvedInput, defaultOutput: alternate };
      }

      return { defaultInput: resolvedInput, defaultOutput: resolvedOutput };
    }
  }

  const fallbackOut =
    mintOf(resolvedInput) === mintOf(deps.usdcFallback) ? deps.solFallback : deps.usdcFallback;

  return { defaultInput: resolvedInput, defaultOutput: fallbackOut };
}
