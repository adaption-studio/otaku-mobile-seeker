import { getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit';

import { base64ToBytes } from '@/services/solana/codec';
import type { SimulatedInnerInstructionGroup } from '@/services/solana/rpcClient';
import type { FirewallFinding, FirewallVerdict } from './txFirewallTypes';

/**
 * Deterministic Static Instruction Firewall for Assistant-initiated transactions.
 *
 * Hard-blocks (fail-closed, no override in Assistant flow):
 *  - SystemProgram::Assign (1) & AssignWithSeed (10) — account ownership hijack
 *  - SystemProgram::AdvanceNonceAccount (4) — durable nonce delayed execution trap
 *  - SPL Token / Token-2022 SetAuthority (6) — token account ownership takeover
 *  - SPL Token / Token-2022 Approve (4) & ApproveChecked (13) — unlimited delegate drain
 *  - SPL Token / Token-2022 CloseAccount (9) where rent destination !== signerAddress
 *  - Any top-level program outside the Assistant verified program allowlist
 */

export const SYSTEM_PROGRAM_ID = '11111111111111111111111111111111';

export const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export const ASSOCIATED_TOKEN_PROGRAM_ID = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';

export const COMPUTE_BUDGET_PROGRAM_ID = 'ComputeBudget111111111111111111111111111111';

export const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

export const MEMO_V1_PROGRAM_ID = 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo';

export const JUPITER_V6_PROGRAM_ID = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4';

export const PHOENIX_PROGRAM_ID = 'PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY';

export const METEORA_DBC_PROGRAM_ID = 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN';

export const METAPLEX_TOKEN_METADATA_PROGRAM_ID = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';

export const ASSISTANT_ALLOWED_PROGRAMS = new Set<string>([
  SYSTEM_PROGRAM_ID,
  SPL_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  COMPUTE_BUDGET_PROGRAM_ID,
  MEMO_PROGRAM_ID,
  MEMO_V1_PROGRAM_ID,
  JUPITER_V6_PROGRAM_ID,
  PHOENIX_PROGRAM_ID,
  METEORA_DBC_PROGRAM_ID,
  METAPLEX_TOKEN_METADATA_PROGRAM_ID,
]);

const SYSTEM_IX_ASSIGN = 1;

const SYSTEM_IX_ADVANCE_NONCE = 4;

const SYSTEM_IX_ASSIGN_WITH_SEED = 10;

const TOKEN_IX_APPROVE = 4;

const TOKEN_IX_SET_AUTHORITY = 6;

const TOKEN_IX_CLOSE_ACCOUNT = 9;

const TOKEN_IX_APPROVE_CHECKED = 13;

function readU32LE(data: Uint8Array): number | null {
  if (data.length < 4) {
    return null;
  }

  return (
    (data[0] | (data[1] << 8) | (data[2] << 16) | (data[3] << 24)) >>> 0
  );
}

function inspectSingleInstruction(params: {
  programId: string;
  accountIndices: readonly number[];
  data: Uint8Array;
  resolvedAccountKeys: readonly string[];
  signerAddress: string;
  checkAllowlist: boolean;
  findings: FirewallFinding[];
}): void {
  const { programId, accountIndices, data, resolvedAccountKeys, signerAddress, checkAllowlist, findings } =
    params;

  if (checkAllowlist && !ASSISTANT_ALLOWED_PROGRAMS.has(programId)) {
    findings.push({
      code: 'disallowed_program',
      severity: 'block',
      programId,
      message: `Program ${programId.slice(0, 8)}… is not on the Assistant verified allowlist.`,
    });
  }

  if (programId === SYSTEM_PROGRAM_ID) {
    const ixType = readU32LE(data);

    if (ixType === SYSTEM_IX_ASSIGN || ixType === SYSTEM_IX_ASSIGN_WITH_SEED) {
      findings.push({
        code: 'blocked_assign',
        severity: 'block',
        programId,
        message: 'Blocked SystemProgram::Assign instruction (account ownership takeover risk).',
      });
    } else if (ixType === SYSTEM_IX_ADVANCE_NONCE) {
      findings.push({
        code: 'blocked_durable_nonce',
        severity: 'block',
        programId,
        message: 'Blocked durable nonce instruction (delayed execution risk).',
      });
    }

    return;
  }

  if (programId === SPL_TOKEN_PROGRAM_ID || programId === TOKEN_2022_PROGRAM_ID) {
    const discriminator = data[0];

    if (discriminator === TOKEN_IX_SET_AUTHORITY) {
      findings.push({
        code: 'blocked_set_authority',
        severity: 'block',
        programId,
        message: 'Blocked SPL Token SetAuthority instruction (token account takeover risk).',
      });
    } else if (discriminator === TOKEN_IX_APPROVE || discriminator === TOKEN_IX_APPROVE_CHECKED) {
      findings.push({
        code: 'blocked_delegate_approve',
        severity: 'block',
        programId,
        message: 'Blocked SPL Token Approve delegate instruction (drainer approval risk).',
      });
    } else if (discriminator === TOKEN_IX_CLOSE_ACCOUNT) {
      const destIndex = accountIndices[1];
      const destAddress = destIndex !== undefined ? resolvedAccountKeys[destIndex] : undefined;

      if (destAddress !== signerAddress) {
        findings.push({
          code: 'blocked_close_account_external',
          severity: 'block',
          programId,
          message: 'Blocked CloseAccount sending rent lamports to an external address.',
        });
      }
    }
  }
}

export function auditTransactionInstructions(params: {
  transactionBase64: string;
  resolvedAccountKeys: readonly string[];
  signerAddress: string;
  innerInstructions?: readonly SimulatedInnerInstructionGroup[];
}): FirewallVerdict {
  const { transactionBase64, resolvedAccountKeys, signerAddress, innerInstructions = [] } = params;
  const findings: FirewallFinding[] = [];
  const programSet = new Set<string>();

  let message: ReturnType<ReturnType<typeof getCompiledTransactionMessageDecoder>['decode']>;

  try {
    const tx = getTransactionDecoder().decode(base64ToBytes(transactionBase64));

    message = getCompiledTransactionMessageDecoder().decode(tx.messageBytes);
  } catch {
    return {
      allowed: false,
      findings: [
        {
          code: 'malformed_transaction',
          severity: 'block',
          message: 'Transaction could not be decoded for security inspection.',
        },
      ],
      programIds: [],
    };
  }

  for (const ix of message.instructions) {
    const programId = resolvedAccountKeys[ix.programAddressIndex];

    if (programId === undefined) {
      findings.push({
        code: 'unresolved_alt',
        severity: 'block',
        message: `Instruction references unresolved program index ${ix.programAddressIndex}.`,
      });
      continue;
    }

    programSet.add(programId);

    const data = ix.data !== undefined ? Uint8Array.from(ix.data) : new Uint8Array(0);
    const accounts = ix.accountIndices !== undefined ? [...ix.accountIndices] : [];

    inspectSingleInstruction({
      programId,
      accountIndices: accounts,
      data,
      resolvedAccountKeys,
      signerAddress,
      checkAllowlist: true,
      findings,
    });
  }

  for (const group of innerInstructions) {
    for (const innerIx of group.instructions) {
      const programId = resolvedAccountKeys[innerIx.programIdIndex];

      if (programId === undefined) {
        continue;
      }

      const data =
        innerIx.data !== undefined ? base64ToBytes(innerIx.data) : new Uint8Array(0);

      inspectSingleInstruction({
        programId,
        accountIndices: innerIx.accounts ?? [],
        data,
        resolvedAccountKeys,
        signerAddress,
        checkAllowlist: false,
        findings,
      });
    }
  }

  return {
    allowed: findings.length === 0,
    findings,
    programIds: [...programSet],
  };
}
