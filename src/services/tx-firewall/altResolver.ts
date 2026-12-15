import { getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit';
import { z } from 'zod';

import { base64ToBytes, bytesToBase58 } from '@/services/solana/codec';
import { type ParsedAccountData, rpcClient } from '@/services/solana/rpcClient';

/**
 * Resolves all runtime account keys for both legacy and v0 Solana transactions,
 * including on-chain Address Lookup Tables (ALTs).
 *
 * Security invariant: Fail-closed. If a v0 transaction references an ALT that
 * cannot be fetched or decoded, `resolveTransactionAccountKeys` throws rather
 * than returning a partial account list that could hide malicious instructions.
 */

const ALT_ADDRESSES_OFFSET = 56;

const PUBKEY_BYTES = 32;

const altBase64TupleSchema = z.tuple([z.string().min(1)]).rest(z.string());

const altParsedDataSchema = z.object({
  parsed: z.object({
    info: z.object({
      addresses: z.array(z.string().min(1)),
    }),
  }),
});

export type ResolvedAccountKeys = {
  readonly staticAccounts: readonly string[];
  readonly writableLookupAccounts: readonly string[];
  readonly readonlyLookupAccounts: readonly string[];
  readonly allAccounts: readonly string[];
};

export class AltResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AltResolutionError';
  }
}

export function decodeAltAddressesFromBytes(data: Uint8Array): string[] {
  if (data.length < ALT_ADDRESSES_OFFSET) {
    throw new AltResolutionError('Address Lookup Table account data is truncated.');
  }

  const bodyBytes = data.length - ALT_ADDRESSES_OFFSET;

  if (bodyBytes % PUBKEY_BYTES !== 0) {
    throw new AltResolutionError('Address Lookup Table data length is not 32-byte aligned.');
  }

  const count = bodyBytes / PUBKEY_BYTES;
  const addresses: string[] = [];

  for (let i = 0; i < count; i++) {
    const start = ALT_ADDRESSES_OFFSET + i * PUBKEY_BYTES;
    const slice = data.subarray(start, start + PUBKEY_BYTES);

    addresses.push(bytesToBase58(slice));
  }

  return addresses;
}

function extractAltAddressesFromRpcData(data: ParsedAccountData | string[]): string[] | null {
  const tupleParsed = altBase64TupleSchema.safeParse(data);

  if (tupleParsed.success) {
    return decodeAltAddressesFromBytes(base64ToBytes(tupleParsed.data[0]));
  }

  const objectParsed = altParsedDataSchema.safeParse(data);

  if (objectParsed.success) {
    return objectParsed.data.parsed.info.addresses;
  }

  return null;
}

export async function resolveTransactionAccountKeys(
  transactionBase64: string,
): Promise<ResolvedAccountKeys> {
  const tx = getTransactionDecoder().decode(base64ToBytes(transactionBase64));
  const message = getCompiledTransactionMessageDecoder().decode(tx.messageBytes);
  const staticAccounts = [...message.staticAccounts];

  const lookups =
    'addressTableLookups' in message && Array.isArray(message.addressTableLookups)
      ? message.addressTableLookups
      : [];

  if (lookups.length === 0) {
    return {
      staticAccounts,
      writableLookupAccounts: [],
      readonlyLookupAccounts: [],
      allAccounts: staticAccounts,
    };
  }

  const tableAddresses = lookups.map((lookup) => String(lookup.lookupTableAddress));
  const fetchedTables = await rpcClient.getMultipleAccounts(tableAddresses);

  if (fetchedTables.length !== tableAddresses.length) {
    throw new AltResolutionError('RPC returned mismatched ALT account count.');
  }

  const writableLookupAccounts: string[] = [];
  const readonlyLookupAccounts: string[] = [];

  for (let i = 0; i < lookups.length; i++) {
    const lookup = lookups[i];
    const tableAccount = fetchedTables[i];

    if (tableAccount === null || tableAccount === undefined) {
      throw new AltResolutionError(`Address Lookup Table ${tableAddresses[i]} not found on chain.`);
    }

    const addresses = extractAltAddressesFromRpcData(tableAccount.data);

    if (addresses === null) {
      throw new AltResolutionError(`Address Lookup Table ${tableAddresses[i]} could not be decoded.`);
    }

    for (const idx of lookup.writableIndexes) {
      const resolved = addresses[idx];

      if (resolved === undefined) {
        throw new AltResolutionError(`ALT writable index ${idx} out of bounds.`);
      }

      writableLookupAccounts.push(resolved);
    }

    for (const idx of lookup.readonlyIndexes) {
      const resolved = addresses[idx];

      if (resolved === undefined) {
        throw new AltResolutionError(`ALT readonly index ${idx} out of bounds.`);
      }

      readonlyLookupAccounts.push(resolved);
    }
  }

  return {
    staticAccounts,
    writableLookupAccounts,
    readonlyLookupAccounts,
    allAccounts: [...staticAccounts, ...writableLookupAccounts, ...readonlyLookupAccounts],
  };
}
