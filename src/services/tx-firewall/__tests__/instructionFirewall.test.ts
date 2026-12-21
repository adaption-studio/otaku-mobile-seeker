import { describe, expect, it, mock } from 'bun:test';
import {
  address,
  appendTransactionMessageInstruction,
  compileTransactionMessage,
  createTransactionMessage,
  getCompiledTransactionMessageEncoder,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Blockhash,
  type SignatureBytes,
  type TransactionMessageBytes,
} from '@solana/kit';

mock.module('@/services/solana/rpcClient', () => ({
  rpcClient: {
    getMultipleAccounts: async () => [],
  },
}));

import { base58ToBytes, bytesToBase64 } from '@/services/solana/codec';
import { assistantTxProposalSchema } from '../txFirewallTypes';

const { decodeAltAddressesFromBytes } = await import('../altResolver');

const {
  auditTransactionInstructions,
  BAGS_FEE_SHARE_V2_PROGRAM_ID,
  DRIFT_PROGRAM_ID,
  KAMINO_FARMS_PROGRAM_ID,
  KAMINO_LEND_PROGRAM_ID,
  PUMP_MAYHEM_PROGRAM_ID,
  PUMP_PROGRAM_ID,
  RAYDIUM_LAUNCHLAB_PROGRAM_ID,
  KAMINO_VAULT_PROGRAM_ID,
  MARINADE_PROGRAM_ID,
  METAPLEX_TOKEN_METADATA_PROGRAM_ID,
  METEORA_DBC_PROGRAM_ID,
  SPL_TOKEN_PROGRAM_ID,
  STAKE_PROGRAM_ID,
  SYSTEM_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} = await import('../instructionFirewall');

const SIGNER = '11111111111111111111111111111112';

const ATTACKER = '11111111111111111111111111111113';

const MALICIOUS_PROGRAM = '11111111111111111111111111111119';

// SAFETY: Valid 32-byte Base58 dummy blockhash fixture for unit tests.
const DUMMY_BLOCKHASH = '11111111111111111111111111111111' as Blockhash;

function buildTestTxBase64(params: {
  accounts: readonly string[];
  programIndex: number;
  accountIndices: readonly number[];
  data: Uint8Array;
}): string {
  const messageBytes = new Uint8Array(
    getCompiledTransactionMessageEncoder().encode({
      version: 'legacy',
      header: {
        numSignerAccounts: 1,
        numReadonlySignerAccounts: 0,
        numReadonlyNonSignerAccounts: 1,
      },
      // SAFETY: All fixture account strings are valid Base58 Solana addresses.
      staticAccounts: params.accounts.map((a) => a as Address),
      lifetimeToken: DUMMY_BLOCKHASH,
      instructions: [
        {
          programAddressIndex: params.programIndex,
          accountIndices: [...params.accountIndices],
          data: params.data,
        },
      ],
    }),
  );

  // SAFETY: Encoded `messageBytes` and null signature map match `@solana/kit` test fixture encoding.
  const txBytes = new Uint8Array(
    getTransactionEncoder().encode({
      messageBytes: messageBytes as never,
      signatures: { [params.accounts[0] as Address]: null as SignatureBytes | null },
    }),
  );

  return bytesToBase64(txBytes);
}

function u32le(value: number): Uint8Array {
  const out = new Uint8Array(4);
  out[0] = value & 0xff;
  out[1] = (value >> 8) & 0xff;
  out[2] = (value >> 16) & 0xff;
  out[3] = (value >> 24) & 0xff;

  return out;
}

describe('instructionFirewall & altResolver', () => {
  it('allows legitimate SystemProgram::Transfer', () => {
    const accounts = [SIGNER, ATTACKER, SYSTEM_PROGRAM_ID];
    const data = new Uint8Array(12);
    data.set(u32le(2), 0); // SystemProgram::Transfer = 2

    const txBase64 = buildTestTxBase64({
      accounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data,
    });

    const verdict = auditTransactionInstructions({
      transactionBase64: txBase64,
      resolvedAccountKeys: accounts,
      signerAddress: SIGNER,
    });

    expect(verdict.allowed).toBe(true);
    expect(verdict.findings).toHaveLength(0);
  });

  it('hard-blocks SystemProgram::Assign and durable nonce AdvanceNonceAccount', () => {
    const accounts = [SIGNER, ATTACKER, SYSTEM_PROGRAM_ID];

    const assignTx = buildTestTxBase64({
      accounts,
      programIndex: 2,
      accountIndices: [0],
      data: u32le(1),
    });

    const assignVerdict = auditTransactionInstructions({
      transactionBase64: assignTx,
      resolvedAccountKeys: accounts,
      signerAddress: SIGNER,
    });

    expect(assignVerdict.allowed).toBe(false);
    expect(assignVerdict.findings[0]?.code).toBe('blocked_assign');

    const nonceTx = buildTestTxBase64({
      accounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: u32le(4),
    });

    const nonceVerdict = auditTransactionInstructions({
      transactionBase64: nonceTx,
      resolvedAccountKeys: accounts,
      signerAddress: SIGNER,
    });

    expect(nonceVerdict.allowed).toBe(false);
    expect(nonceVerdict.findings[0]?.code).toBe('blocked_durable_nonce');
  });

  it('hard-blocks SPL Token & Token-2022 SetAuthority, Approve, and external CloseAccount', () => {
    for (const tokenProgram of [SPL_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
      const accounts = [SIGNER, ATTACKER, tokenProgram];

      const setAuthTx = buildTestTxBase64({
        accounts,
        programIndex: 2,
        accountIndices: [0, 1],
        data: new Uint8Array([6, 0, 1]),
      });

      expect(
        auditTransactionInstructions({
          transactionBase64: setAuthTx,
          resolvedAccountKeys: accounts,
          signerAddress: SIGNER,
        }).findings[0]?.code,
      ).toBe('blocked_set_authority');

      const approveTx = buildTestTxBase64({
        accounts,
        programIndex: 2,
        accountIndices: [0, 1],
        data: new Uint8Array([4, 255, 255, 255, 255, 255, 255, 255, 255]),
      });

      expect(
        auditTransactionInstructions({
          transactionBase64: approveTx,
          resolvedAccountKeys: accounts,
          signerAddress: SIGNER,
        }).findings[0]?.code,
      ).toBe('blocked_delegate_approve');

      const closeExternalTx = buildTestTxBase64({
        accounts,
        programIndex: 2,
        accountIndices: [0, 1, 0],
        data: new Uint8Array([9]),
      });

      expect(
        auditTransactionInstructions({
          transactionBase64: closeExternalTx,
          resolvedAccountKeys: accounts,
          signerAddress: SIGNER,
        }).findings[0]?.code,
      ).toBe('blocked_close_account_external');

      // Self CloseAccount (rent returned to SIGNER) is allowed
      const closeSelfTx = buildTestTxBase64({
        accounts,
        programIndex: 2,
        accountIndices: [1, 0, 0],
        data: new Uint8Array([9]),
      });

      expect(
        auditTransactionInstructions({
          transactionBase64: closeSelfTx,
          resolvedAccountKeys: accounts,
          signerAddress: SIGNER,
        }).allowed,
      ).toBe(true);
    }
  });

  it('blocks unverified top-level programs and hidden inner-CPI SetAuthority drains', () => {
    const accounts = [SIGNER, ATTACKER, MALICIOUS_PROGRAM];

    const unknownProgramTx = buildTestTxBase64({
      accounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: new Uint8Array([1]),
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: unknownProgramTx,
        resolvedAccountKeys: accounts,
        signerAddress: SIGNER,
      }).findings[0]?.code,
    ).toBe('disallowed_program');

    // Benign top-level transfer, but simulated inner CPI performs SetAuthority
    const cpiAccounts = [SIGNER, ATTACKER, SYSTEM_PROGRAM_ID, SPL_TOKEN_PROGRAM_ID];

    const benignTransfer = buildTestTxBase64({
      accounts: cpiAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: u32le(2),
    });

    const cpiVerdict = auditTransactionInstructions({
      transactionBase64: benignTransfer,
      resolvedAccountKeys: cpiAccounts,
      signerAddress: SIGNER,
      innerInstructions: [
        {
          index: 0,
          instructions: [
            {
              programIdIndex: 3,
              accounts: [0, 1],
              data: bytesToBase64(new Uint8Array([6, 0, 1])),
            },
          ],
        },
      ],
    });

    expect(cpiVerdict.allowed).toBe(false);
    expect(cpiVerdict.findings[0]?.code).toBe('blocked_set_authority');
  });

  it('decodes valid ALT bytes and rejects truncated/misaligned ALT buffers fail-closed', () => {
    const validAlt = new Uint8Array(56 + 64);
    validAlt[56 + 31] = 1;
    validAlt[56 + 63] = 2;

    const decoded = decodeAltAddressesFromBytes(validAlt);
    expect(decoded).toHaveLength(2);

    expect(() => decodeAltAddressesFromBytes(new Uint8Array(20))).toThrow();
    expect(() => decodeAltAddressesFromBytes(new Uint8Array(56 + 17))).toThrow();
  });

  it('allows Jupiter Studio Meteora DBC and Metaplex Token Metadata programs while keeping inner-CPI drains blocked', () => {
    const dbcAccounts = [SIGNER, ATTACKER, METEORA_DBC_PROGRAM_ID];

    const dbcTx = buildTestTxBase64({
      accounts: dbcAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: new Uint8Array([1, 2, 3, 4]),
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: dbcTx,
        resolvedAccountKeys: dbcAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    const metadataAccounts = [SIGNER, ATTACKER, METAPLEX_TOKEN_METADATA_PROGRAM_ID];

    const metadataTx = buildTestTxBase64({
      accounts: metadataAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: new Uint8Array([33, 1, 0]),
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: metadataTx,
        resolvedAccountKeys: metadataAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    const innerCpiDrain = auditTransactionInstructions({
      transactionBase64: dbcTx,
      resolvedAccountKeys: [SIGNER, ATTACKER, METEORA_DBC_PROGRAM_ID, SPL_TOKEN_PROGRAM_ID],
      signerAddress: SIGNER,
      innerInstructions: [
        {
          index: 0,
          instructions: [
            {
              programIdIndex: 3,
              accounts: [0, 1],
              data: bytesToBase64(new Uint8Array([6, 0, 1])),
            },
          ],
        },
      ],
    });

    expect(innerCpiDrain.allowed).toBe(false);
    expect(innerCpiDrain.findings[0]?.code).toBe('blocked_set_authority');
  });

  it('allows native SPL & Token-2022 BurnChecked [15] + self CloseAccount [9] while blocking external CloseAccount', () => {
    for (const tokenProgram of [SPL_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
      const burnAndCloseMsgBytes = new Uint8Array(
        getCompiledTransactionMessageEncoder().encode({
          version: 'legacy',
          header: {
            numSignerAccounts: 1,
            numReadonlySignerAccounts: 0,
            numReadonlyNonSignerAccounts: 1,
          },
          // [0] SIGNER, [1] tokenAccount/mint placeholder, [2] tokenProgram
          // SAFETY: All test fixture account addresses are valid Base58 Solana addresses.
          staticAccounts: [SIGNER as Address, ATTACKER as Address, tokenProgram as Address],
          lifetimeToken: DUMMY_BLOCKHASH,
          instructions: [
            {
              // BurnChecked (15) + 8B u64 amount + 1B decimals
              programAddressIndex: 2,
              accountIndices: [1, 1, 0],
              data: new Uint8Array([15, 1, 0, 0, 0, 0, 0, 0, 0, 6]),
            },
            {
              // CloseAccount (9): [tokenAccount, destination=SIGNER, authority=SIGNER]
              programAddressIndex: 2,
              accountIndices: [1, 0, 0],
              data: new Uint8Array([9]),
            },
          ],
        }),
      );

      // SAFETY: Encoded `burnAndCloseMsgBytes` and null signature slot match `@solana/kit` test encoding.
      const safeBurnCloseTx = bytesToBase64(
        new Uint8Array(
          getTransactionEncoder().encode({
            messageBytes: burnAndCloseMsgBytes as never,
            signatures: { [SIGNER as Address]: null as SignatureBytes | null },
          }),
        ),
      );

      expect(
        auditTransactionInstructions({
          transactionBase64: safeBurnCloseTx,
          resolvedAccountKeys: [SIGNER, ATTACKER, tokenProgram],
          signerAddress: SIGNER,
        }).allowed,
      ).toBe(true);

      // External CloseAccount (rent sent to ATTACKER) must remain hard-blocked
      const unsafeCloseTx = buildTestTxBase64({
        accounts: [SIGNER, ATTACKER, tokenProgram],
        programIndex: 2,
        accountIndices: [1, 1, 0],
        data: new Uint8Array([9]),
      });

      const verdict = auditTransactionInstructions({
        transactionBase64: unsafeCloseTx,
        resolvedAccountKeys: [SIGNER, ATTACKER, tokenProgram],
        signerAddress: SIGNER,
      });

      expect(verdict.allowed).toBe(false);
      expect(verdict.findings[0]?.code).toBe('blocked_close_account_external');
    }
  });

  it('validates predict_close, predict_claim, perp_close, and studio_claim_fee proposal envelopes', () => {
    const validBase64 = 'A'.repeat(64);

    for (const kind of ['predict_close', 'predict_claim', 'perp_close', 'studio_claim_fee'] as const) {
      const parsed = assistantTxProposalSchema.safeParse({
        id: `prop_${kind}`,
        kind,
        transactionBase64: validBase64,
        submitMode: kind.startsWith('predict_') ? 'jupiter_prediction' : 'rpc',
        predictionMeta: kind.startsWith('predict_')
          ? { executionContext: { relayId: 'ctx_123' } }
          : undefined,
      });

      expect(parsed.success).toBe(true);
    }

    expect(
      assistantTxProposalSchema.safeParse({
        id: 'prop_short',
        kind: 'studio_claim_fee',
        transactionBase64: 'short',
      }).success,
    ).toBe(false);

    expect(
      assistantTxProposalSchema.safeParse({
        id: 'prop_oversize',
        kind: 'perp_close',
        transactionBase64: 'A'.repeat(20_000),
      }).success,
    ).toBe(false);
  });

  it('validates limit_order and dca_order Jupiter Trigger V2 proposal envelopes with triggerMeta', () => {
    const validBase64 = 'B'.repeat(64);

    const triggerCases = [
      { kind: 'limit_order_create', submitMode: 'jupiter_trigger_create_price', orderId: undefined },
      { kind: 'limit_order_cancel', submitMode: 'jupiter_trigger_cancel_price', orderId: 'ord_price_1' },
      { kind: 'dca_order_create', submitMode: 'jupiter_trigger_create_dca', orderId: undefined },
      { kind: 'dca_order_cancel', submitMode: 'jupiter_trigger_cancel_dca', orderId: 'ord_dca_1' },
    ] as const;

    for (const tc of triggerCases) {
      const parsed = assistantTxProposalSchema.safeParse({
        id: `prop_${tc.kind}`,
        kind: tc.kind,
        transactionBase64: validBase64,
        submitMode: tc.submitMode,
        triggerMeta: {
          requestId: 'req_trigger_123',
          orderId: tc.orderId,
        },
      });

      expect(parsed.success).toBe(true);
    }

    expect(
      assistantTxProposalSchema.safeParse({
        id: 'prop_bad_meta',
        kind: 'limit_order_create',
        transactionBase64: validBase64,
        submitMode: 'jupiter_trigger_create_price',
        triggerMeta: { requestId: '' },
      }).success,
    ).toBe(false);
  });

  it('allowlists verified Yield.xyz Solana protocols and enforces Stake Program withdrawer/recipient security guards', () => {
    for (const yieldProgram of [
      MARINADE_PROGRAM_ID,
      KAMINO_LEND_PROGRAM_ID,
      KAMINO_VAULT_PROGRAM_ID,
      KAMINO_FARMS_PROGRAM_ID,
      DRIFT_PROGRAM_ID,
    ]) {
      const accounts = [SIGNER, ATTACKER, yieldProgram];

      const tx = buildTestTxBase64({
        accounts,
        programIndex: 2,
        accountIndices: [0, 1],
        data: new Uint8Array([1, 2, 3, 4]),
      });

      expect(
        auditTransactionInstructions({
          transactionBase64: tx,
          resolvedAccountKeys: accounts,
          signerAddress: SIGNER,
        }).allowed,
      ).toBe(true);
    }

    const stakeAccounts = [SIGNER, ATTACKER, STAKE_PROGRAM_ID];
    const signerBytes = base58ToBytes(SIGNER);
    const attackerBytes = base58ToBytes(ATTACKER);

    // 1. Stake::Initialize (0) allowed when withdrawer === SIGNER (even if staker is Marinade/ATTACKER)
    const initAllowedData = new Uint8Array(68);
    initAllowedData.set(u32le(0), 0);
    initAllowedData.set(attackerBytes, 4); // staker
    initAllowedData.set(signerBytes, 36); // withdrawer

    const initAllowedTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: initAllowedData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: initAllowedTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    // 2. Stake::Initialize (0) hard-blocked when withdrawer !== SIGNER
    const initBlockedData = new Uint8Array(68);
    initBlockedData.set(u32le(0), 0);
    initBlockedData.set(signerBytes, 4);
    initBlockedData.set(attackerBytes, 36);

    const initBlockedTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: initBlockedData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: initBlockedTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).findings[0]?.code,
    ).toBe('blocked_stake_withdraw_authority');

    // 3. Stake::Authorize (1) with Staker = 0 to external pubkey allowed (Marinade Native delegation)
    const authStakerData = new Uint8Array(40);
    authStakerData.set(u32le(1), 0);
    authStakerData.set(attackerBytes, 4);
    authStakerData.set(u32le(0), 36); // Staker

    const authStakerTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: authStakerData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: authStakerTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    // 4. Stake::Authorize (1) with Withdrawer = 1 to ATTACKER hard-blocked
    const authWithdrawerData = new Uint8Array(40);
    authWithdrawerData.set(u32le(1), 0);
    authWithdrawerData.set(attackerBytes, 4);
    authWithdrawerData.set(u32le(1), 36); // Withdrawer

    const authWithdrawerTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: authWithdrawerData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: authWithdrawerTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).findings[0]?.code,
    ).toBe('blocked_stake_withdraw_authority');

    // 5. Stake::AuthorizeChecked (10) with Withdrawer = 1 to ATTACKER (index 1) hard-blocked
    const authCheckedData = new Uint8Array(8);
    authCheckedData.set(u32le(10), 0);
    authCheckedData.set(u32le(1), 4);

    const authCheckedTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 0, 0, 1],
      data: authCheckedData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: authCheckedTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).findings[0]?.code,
    ).toBe('blocked_stake_withdraw_authority');

    // 6. Stake::Withdraw (4) hard-blocked when recipient !== SIGNER, allowed when recipient === SIGNER
    const withdrawData = new Uint8Array(12);
    withdrawData.set(u32le(4), 0);

    const withdrawExternalTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [0, 1],
      data: withdrawData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: withdrawExternalTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).findings[0]?.code,
    ).toBe('blocked_stake_withdraw_external');

    const withdrawSelfTx = buildTestTxBase64({
      accounts: stakeAccounts,
      programIndex: 2,
      accountIndices: [1, 0],
      data: withdrawData,
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: withdrawSelfTx,
        resolvedAccountKeys: stakeAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);
  });

  it('validates yield_enter, yield_exit, and yield_manage proposal envelopes with yieldMeta', () => {
    const validBase64 = 'C'.repeat(64);

    for (const kind of ['yield_enter', 'yield_exit', 'yield_manage'] as const) {
      const parsed = assistantTxProposalSchema.safeParse({
        id: `prop_${kind}`,
        kind,
        transactionBase64: validBase64,
        submitMode: 'yield_xyz_rpc',
        yieldMeta: {
          transactionId: 'tx_yield_1',
          actionId: 'act_yield_1',
          yieldId: 'solana-sol-native-multivalidator-staking',
          stepIndex: 0,
          totalSteps: 2,
        },
      });

      expect(parsed.success).toBe(true);
    }
  });

  it('audits Solana v1 (Bags.fm) and Pump.fun create_v2 transactions accurately while blocking v1 attacks', () => {
    const payer = address(SIGNER);

    const buildV1Tx = (
      programId: string,
      data: Uint8Array,
    ): { txBase64: string; accounts: string[] } => {
      const msgV1 = appendTransactionMessageInstruction(
        {
          programAddress: address(programId),
          accounts: [{ address: payer, role: 3 }],
          data,
        },
        setTransactionMessageLifetimeUsingBlockhash(
          {
            blockhash: '11111111111111111111111111111111' as Blockhash,
            lastValidBlockHeight: 100n,
          },
          setTransactionMessageFeePayer(payer, createTransactionMessage({ version: 1 })),
        ),
      );

      const compiled = compileTransactionMessage(msgV1);
      const msgBytes = getCompiledTransactionMessageEncoder().encode(compiled);

      const txBytes = getTransactionEncoder().encode({
        // SAFETY: `getCompiledTransactionMessageEncoder().encode` returns exact serialized TransactionMessageBytes.
        messageBytes: msgBytes as TransactionMessageBytes,
        signatures: { [payer]: null },
      });

      return {
        txBase64: bytesToBase64(new Uint8Array(txBytes)),
        accounts: [...compiled.staticAccounts],
      };
    };

    // Valid Bags.fm v1 launch transactions (Bags Fee Share V2 + Raydium LaunchLab)
    const bagsV1 = buildV1Tx(BAGS_FEE_SHARE_V2_PROGRAM_ID, new Uint8Array([1, 2, 3, 4]));

    expect(
      auditTransactionInstructions({
        transactionBase64: bagsV1.txBase64,
        resolvedAccountKeys: bagsV1.accounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    const raydiumV1 = buildV1Tx(RAYDIUM_LAUNCHLAB_PROGRAM_ID, new Uint8Array([9, 8, 7]));

    expect(
      auditTransactionInstructions({
        transactionBase64: raydiumV1.txBase64,
        resolvedAccountKeys: raydiumV1.accounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);

    // Malicious Solana v1 SystemProgram::Assign (1) MUST be hard-blocked!
    const assignData = new Uint8Array(36);

    assignData[0] = 1;

    const maliciousAssignV1 = buildV1Tx(SYSTEM_PROGRAM_ID, assignData);

    const assignVerdict = auditTransactionInstructions({
      transactionBase64: maliciousAssignV1.txBase64,
      resolvedAccountKeys: maliciousAssignV1.accounts,
      signerAddress: SIGNER,
    });

    expect(assignVerdict.allowed).toBe(false);
    expect(assignVerdict.findings[0]?.code).toBe('blocked_assign');

    // Unverified program in Solana v1 MUST be hard-blocked!
    const unverifiedV1 = buildV1Tx(ATTACKER, new Uint8Array([0]));

    const unverifiedVerdict = auditTransactionInstructions({
      transactionBase64: unverifiedV1.txBase64,
      resolvedAccountKeys: unverifiedV1.accounts,
      signerAddress: SIGNER,
    });

    expect(unverifiedVerdict.allowed).toBe(false);
    expect(unverifiedVerdict.findings[0]?.code).toBe('disallowed_program');

    // Valid Pump.fun create_v2 + Mayhem program allowlisted
    const pumpAccounts = [SIGNER, ATTACKER, PUMP_PROGRAM_ID, PUMP_MAYHEM_PROGRAM_ID];

    const pumpTx = buildTestTxBase64({
      accounts: pumpAccounts,
      programIndex: 2,
      accountIndices: [0, 1, 3],
      data: new Uint8Array([214, 144, 76, 236, 95, 139, 49, 180]),
    });

    expect(
      auditTransactionInstructions({
        transactionBase64: pumpTx,
        resolvedAccountKeys: pumpAccounts,
        signerAddress: SIGNER,
      }).allowed,
    ).toBe(true);
  });
});
