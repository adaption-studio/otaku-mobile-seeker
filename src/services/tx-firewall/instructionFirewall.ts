import { getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit';

import { base64ToBytes, bytesToBase58 } from '@/services/solana/codec';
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
 *  - Stake Program Initialize/Authorize changing Withdrawer authority away from signerAddress
 *  - Stake Program Withdraw (4) where recipient !== signerAddress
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

export const PHOENIX_ETERNAL_PERPS_PROGRAM_ID = 'EtrnLzgbS7nMMy5fbD42kXiUzGg8XQzJ972Xtk1cjWih';

export const PHOENIX_EMBER_PROGRAM_ID = 'EMBERpYNE6ehWmXymZZS2skiFmCa9V5dp14e1iduM5qy';

export const METEORA_DBC_PROGRAM_ID = 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN';

export const METEORA_DAMM_V2_PROGRAM_ID = 'cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG';

export const BAGS_FEE_SHARE_V1_PROGRAM_ID = 'FEEhPbKVKnco9EXnaY3i4R5rQVUx91wgVfu8qokixywi';

export const BAGS_FEE_SHARE_V2_PROGRAM_ID = 'FEE2tBhCKAt7shrod19QttSVREUYPiyMzoku1mL1gqVK';

export const RAYDIUM_LAUNCHLAB_PROGRAM_ID = 'LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj';

export const PUMP_PROGRAM_ID = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P';

export const PUMP_MAYHEM_PROGRAM_ID = 'MAyhSmzXzV1pTf7LsNkrNwkWKTo4ougAJ1PPg47MD4e';

export const METAPLEX_TOKEN_METADATA_PROGRAM_ID = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s';

export const STAKE_PROGRAM_ID = 'Stake11111111111111111111111111111111111111';

export const MARINADE_PROGRAM_ID = 'MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD';

export const KAMINO_LEND_PROGRAM_ID = 'KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD';

export const KAMINO_VAULT_PROGRAM_ID = 'KvauGMspG5k6rtzrqqn7WNn3oZdyKqLKwK2XWQ8FLjd';

export const KAMINO_FARMS_PROGRAM_ID = 'FarmsPZpWu9i7Kky8tPN37rs2TpmMrAZrC7S7vJa91Hr';

export const DRIFT_PROGRAM_ID = 'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH';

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
  PHOENIX_ETERNAL_PERPS_PROGRAM_ID,
  PHOENIX_EMBER_PROGRAM_ID,
  METEORA_DBC_PROGRAM_ID,
  METEORA_DAMM_V2_PROGRAM_ID,
  BAGS_FEE_SHARE_V1_PROGRAM_ID,
  BAGS_FEE_SHARE_V2_PROGRAM_ID,
  RAYDIUM_LAUNCHLAB_PROGRAM_ID,
  PUMP_PROGRAM_ID,
  PUMP_MAYHEM_PROGRAM_ID,
  METAPLEX_TOKEN_METADATA_PROGRAM_ID,
  STAKE_PROGRAM_ID,
  MARINADE_PROGRAM_ID,
  KAMINO_LEND_PROGRAM_ID,
  KAMINO_VAULT_PROGRAM_ID,
  KAMINO_FARMS_PROGRAM_ID,
  DRIFT_PROGRAM_ID,
]);

const SYSTEM_IX_ASSIGN = 1;

const SYSTEM_IX_ADVANCE_NONCE = 4;

const SYSTEM_IX_ASSIGN_WITH_SEED = 10;

const TOKEN_IX_APPROVE = 4;

const TOKEN_IX_SET_AUTHORITY = 6;

const TOKEN_IX_CLOSE_ACCOUNT = 9;

const TOKEN_IX_APPROVE_CHECKED = 13;

const STAKE_IX_INITIALIZE = 0;

const STAKE_IX_AUTHORIZE = 1;

const STAKE_IX_WITHDRAW = 4;

const STAKE_IX_AUTHORIZE_WITH_SEED = 8;

const STAKE_IX_INITIALIZE_CHECKED = 9;

const STAKE_IX_AUTHORIZE_CHECKED = 10;

const STAKE_IX_AUTHORIZE_CHECKED_WITH_SEED = 11;

const STAKE_AUTH_STAKER = 0;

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

    return;
  }

  if (programId === STAKE_PROGRAM_ID) {
    const ixType = readU32LE(data);

    if (ixType === STAKE_IX_INITIALIZE) {
      if (data.length < 68 || bytesToBase58(data.slice(36, 68)) !== signerAddress) {
        findings.push({
          code: 'blocked_stake_withdraw_authority',
          severity: 'block',
          programId,
          message: 'Blocked Stake::Initialize assigning withdrawer authority to another wallet.',
        });
      }
    } else if (ixType === STAKE_IX_INITIALIZE_CHECKED) {
      const withdrawerIndex = accountIndices[3];

      const withdrawerAddress =
        withdrawerIndex !== undefined ? resolvedAccountKeys[withdrawerIndex] : undefined;

      if (withdrawerAddress !== signerAddress) {
        findings.push({
          code: 'blocked_stake_withdraw_authority',
          severity: 'block',
          programId,
          message: 'Blocked Stake::InitializeChecked assigning withdrawer authority to another wallet.',
        });
      }
    } else if (ixType === STAKE_IX_AUTHORIZE) {
      const stakeAuthorize = data.length >= 40 ? readU32LE(data.subarray(36, 40)) : null;

      if (stakeAuthorize === null || stakeAuthorize !== STAKE_AUTH_STAKER) {
        const newAuth = data.length >= 40 ? bytesToBase58(data.subarray(4, 36)) : '';

        if (newAuth !== signerAddress) {
          findings.push({
            code: 'blocked_stake_withdraw_authority',
            severity: 'block',
            programId,
            message: 'Blocked Stake::Authorize changing withdrawer authority to another wallet.',
          });
        }
      }
    } else if (ixType === STAKE_IX_AUTHORIZE_CHECKED) {
      const stakeAuthorize = data.length >= 8 ? readU32LE(data.subarray(4, 8)) : null;

      if (stakeAuthorize === null || stakeAuthorize !== STAKE_AUTH_STAKER) {
        const newAuthIndex = accountIndices[3];

        const newAuthAddress =
          newAuthIndex !== undefined ? resolvedAccountKeys[newAuthIndex] : undefined;

        if (newAuthAddress !== signerAddress) {
          findings.push({
            code: 'blocked_stake_withdraw_authority',
            severity: 'block',
            programId,
            message: 'Blocked Stake::AuthorizeChecked changing withdrawer authority to another wallet.',
          });
        }
      }
    } else if (
      ixType === STAKE_IX_AUTHORIZE_WITH_SEED ||
      ixType === STAKE_IX_AUTHORIZE_CHECKED_WITH_SEED
    ) {
      findings.push({
        code: 'blocked_stake_withdraw_authority',
        severity: 'block',
        programId,
        message: 'Blocked seed-based Stake authority transfer instruction.',
      });
    } else if (ixType === STAKE_IX_WITHDRAW) {
      const recipientIndex = accountIndices[1];

      const recipientAddress =
        recipientIndex !== undefined ? resolvedAccountKeys[recipientIndex] : undefined;

      if (recipientAddress !== signerAddress) {
        findings.push({
          code: 'blocked_stake_withdraw_external',
          severity: 'block',
          programId,
          message: 'Blocked Stake::Withdraw sending staked SOL to an external recipient.',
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

  const normalizedInstructions: {
    readonly programAddressIndex: number;
    readonly accountIndices: readonly number[];
    readonly data: Uint8Array;
  }[] = [];

  if (message.version === 1) {
    for (let i = 0; i < message.instructionHeaders.length; i += 1) {
      const header = message.instructionHeaders[i];
      const payload = message.instructionPayloads[i];

      if (header === undefined || payload === undefined) {
        return {
          allowed: false,
          findings: [
            {
              code: 'malformed_transaction',
              severity: 'block',
              message: 'Solana v1 transaction has mismatched instruction headers and payloads.',
            },
          ],
          programIds: [],
        };
      }

      normalizedInstructions.push({
        programAddressIndex: header.programAccountIndex,
        accountIndices: [...payload.instructionAccountIndices],
        data: Uint8Array.from(payload.instructionData),
      });
    }
  } else {
    for (const ix of message.instructions) {
      normalizedInstructions.push({
        programAddressIndex: ix.programAddressIndex,
        accountIndices: ix.accountIndices !== undefined ? [...ix.accountIndices] : [],
        data: ix.data !== undefined ? Uint8Array.from(ix.data) : new Uint8Array(0),
      });
    }
  }

  for (const ix of normalizedInstructions) {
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

    inspectSingleInstruction({
      programId,
      accountIndices: ix.accountIndices,
      data: ix.data,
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
