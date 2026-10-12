import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  blockhash,
  compileTransaction,
  createTransactionMessage,
  getAddressEncoder,
  getProgramDerivedAddress,
  getTransactionEncoder,
  getU32Encoder,
  getU64Encoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit';

import { bytesToBase64 } from './codec';

/**
 * Solana transfer transaction builder.
 *
 * Builds unsigned, fee-payer-bound transactions for native SOL and SPL Token
 * transfers (legacy Token and Token-2022), with optional compute-budget
 * (priority fee) instructions and idempotent destination associated-token-account
 * creation.
 */

export const SYSTEM_PROGRAM_ADDRESS = address('11111111111111111111111111111111');

export const TOKEN_PROGRAM_ADDRESS = address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

export const TOKEN_2022_PROGRAM_ADDRESS = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

export const ASSOCIATED_TOKEN_PROGRAM_ADDRESS = address('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

export const COMPUTE_BUDGET_PROGRAM_ADDRESS = address('ComputeBudget111111111111111111111111111111');

const SYSTEM_TRANSFER_INSTRUCTION = 2;

const TOKEN_TRANSFER_INSTRUCTION = 3;

const ATA_CREATE_IDEMPOTENT_INSTRUCTION = 1;

const COMPUTE_UNIT_LIMIT_INSTRUCTION = 2;

const COMPUTE_UNIT_PRICE_INSTRUCTION = 3;

export type BlockhashLifetime = {
  blockhash: string;
  lastValidBlockHeight: number;
};

export type PriorityFeeOptions = {
  /** Compute unit limit (default: node default when omitted). */
  computeUnitLimit?: number;
  /** Priority fee price in micro-lamports per compute unit. */
  priorityFeeMicroLamports?: number;
};

type Instruction = {
  programAddress: ReturnType<typeof address>;
  accounts: { address: ReturnType<typeof address>; role: AccountRole }[];
  data: Uint8Array;
};

function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }

  return out;
}

function systemTransferData(lamports: bigint): Uint8Array {
  return concatBytes([
    Uint8Array.from(getU32Encoder().encode(SYSTEM_TRANSFER_INSTRUCTION)),
    Uint8Array.from(getU64Encoder().encode(lamports)),
  ]);
}

function tokenTransferData(amountRaw: bigint): Uint8Array {
  return concatBytes([new Uint8Array([TOKEN_TRANSFER_INSTRUCTION]), Uint8Array.from(getU64Encoder().encode(amountRaw))]);
}

function computeBudgetInstructions(options: PriorityFeeOptions | undefined): Instruction[] {
  if (options === undefined) {
    return [];
  }

  const instructions: Instruction[] = [];

  if (options.computeUnitLimit !== undefined) {
    instructions.push({
      programAddress: COMPUTE_BUDGET_PROGRAM_ADDRESS,
      accounts: [],
      data: concatBytes([
        new Uint8Array([COMPUTE_UNIT_LIMIT_INSTRUCTION]),
        Uint8Array.from(getU32Encoder().encode(options.computeUnitLimit)),
      ]),
    });
  }

  if (options.priorityFeeMicroLamports !== undefined) {
    instructions.push({
      programAddress: COMPUTE_BUDGET_PROGRAM_ADDRESS,
      accounts: [],
      data: concatBytes([
        new Uint8Array([COMPUTE_UNIT_PRICE_INSTRUCTION]),
        Uint8Array.from(getU64Encoder().encode(BigInt(options.priorityFeeMicroLamports))),
      ]),
    });
  }

  return instructions;
}

/** Derives the SPL associated token account for an owner + mint + token program. */
export async function deriveAssociatedTokenAddress(
  owner: string,
  mint: string,
  tokenProgram: string = TOKEN_PROGRAM_ADDRESS,
): Promise<string> {
  const encoder = getAddressEncoder();

  const [associatedTokenAddress] = await getProgramDerivedAddress({
    programAddress: ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
    seeds: [
      Uint8Array.from(encoder.encode(address(owner))),
      Uint8Array.from(encoder.encode(address(tokenProgram))),
      Uint8Array.from(encoder.encode(address(mint))),
    ],
  });

  return associatedTokenAddress;
}

function compileToBase64(from: string, lifetime: BlockhashLifetime, instructions: readonly Instruction[]): string {
  const feePayerMessage = setTransactionMessageFeePayer(address(from), createTransactionMessage({ version: 0 }));
  const withInstructions = appendTransactionMessageInstructions(instructions, feePayerMessage);

  const withLifetime = setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: blockhash(lifetime.blockhash), lastValidBlockHeight: BigInt(lifetime.lastValidBlockHeight) },
    withInstructions,
  );

  const transaction = compileTransaction(withLifetime);

  return bytesToBase64(new Uint8Array(getTransactionEncoder().encode(transaction)));
}

/** Builds a native SOL transfer (lamports = SOL × 1e9). */
export function buildSolTransferTransaction(input: {
  from: string;
  to: string;
  lamports: bigint;
  lifetime: BlockhashLifetime;
  priorityFee?: PriorityFeeOptions;
}): string {
  return compileToBase64(input.from, input.lifetime, [
    ...computeBudgetInstructions(input.priorityFee),
    {
      programAddress: SYSTEM_PROGRAM_ADDRESS,
      accounts: [
        { address: address(input.from), role: AccountRole.WRITABLE_SIGNER },
        { address: address(input.to), role: AccountRole.WRITABLE },
      ],
      data: systemTransferData(input.lamports),
    },
  ]);
}

/**
 * Builds an SPL Token transfer. When `createDestinationAta` is true, an
 * idempotent associated-token-account creation instruction is prepended so the
 * recipient does not need a pre-existing token account. `tokenProgram` selects
 * legacy Token (default) or Token-2022.
 */
export function buildSplTransferTransaction(input: {
  from: string;
  to: string;
  mint: string;
  amountRaw: bigint;
  lifetime: BlockhashLifetime;
  createDestinationAta: boolean;
  sourceAta: string;
  destinationAta: string;
  tokenProgram?: string;
  priorityFee?: PriorityFeeOptions;
}): string {
  const tokenProgram = input.tokenProgram ?? TOKEN_PROGRAM_ADDRESS;
  const instructions: Instruction[] = [...computeBudgetInstructions(input.priorityFee)];

  if (input.createDestinationAta) {
    instructions.push({
      programAddress: ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
      accounts: [
        { address: address(input.from), role: AccountRole.WRITABLE_SIGNER },
        { address: address(input.destinationAta), role: AccountRole.WRITABLE },
        { address: address(input.to), role: AccountRole.READONLY },
        { address: address(input.mint), role: AccountRole.READONLY },
        { address: SYSTEM_PROGRAM_ADDRESS, role: AccountRole.READONLY },
        { address: address(tokenProgram), role: AccountRole.READONLY },
      ],
      data: new Uint8Array([ATA_CREATE_IDEMPOTENT_INSTRUCTION]),
    });
  }

  instructions.push({
    programAddress: address(tokenProgram),
    accounts: [
      { address: address(input.sourceAta), role: AccountRole.WRITABLE },
      { address: address(input.destinationAta), role: AccountRole.WRITABLE },
      { address: address(input.from), role: AccountRole.READONLY_SIGNER },
    ],
    data: tokenTransferData(input.amountRaw),
  });

  return compileToBase64(input.from, input.lifetime, instructions);
}
