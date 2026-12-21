import { describe, expect, test } from 'bun:test';

import { chatDisplayText } from '@/services/chat/chatProtocol';
import {
  cardLoadingSchema,
  escapeApproxTildesForMarkdown,
  normalizeMarkdownTables,
  otakuCardSchema,
  parseOtakuStructuredMessage,
  safeHttpsUrl,
  tokenCleanupCardSchema,
  tokenLaunchCardSchema,
} from '../structuredOutputSchema';

describe('structuredOutputSchema (12-card union + streaming parser)', () => {
  test('streams partial JSON content cleanly without exposing raw braces', () => {
    const partial = '{"content":"Bonk is surging +12%\\n\\nStrong volume","card":{"type":"token_';
    const parsed = parseOtakuStructuredMessage(partial, true);

    expect(parsed.content).toBe('Bonk is surging +12%\n\nStrong volume');
    expect(parsed.card.type).toBe('conversation');

    // Never flashes empty on mid-escape trailing backslash or partial \uXX sequence
    expect(chatDisplayText('{"content":"Checking SOL\\')).toBe('Checking SOL');
    expect(chatDisplayText('{"content":"Checking SOL\\u00')).toBe('Checking SOL');
  });

  test('normalizeMarkdownTables repairs collapsed inline GFM tables and preserves code fences', () => {
    const collapsed =
      '3. Bonding curve preset — pick one: | Preset | Start → Graduate mcap | Notes | |--------|----------------------|-------| | **meme** | 16K → 69K USDC | Fast || **indie** | 32K → 240K USDC | Vested |';

    const fixed = normalizeMarkdownTables(collapsed);

    expect(fixed).toContain('3. Bonding curve preset — pick one:\n\n| Preset | Start → Graduate mcap | Notes |');
    expect(fixed).toContain('\n|--------|----------------------|-------|\n');
    expect(fixed).toContain('| **meme** | 16K → 69K USDC | Fast |\n| **indie** | 32K → 240K USDC | Vested |');

    const fenced = '```text\nkeep: | A | B | |---|---| | 1 | 2 |\n```';

    expect(normalizeMarkdownTables(fenced)).toBe(fenced);

    // Standard multi-line table directly after prose gets a blank line inserted before header
    const missingBlankLine = 'Compare launchpads:\n| Venue | Quote |\n|---|---|\n| Jupiter | USDC |';

    expect(normalizeMarkdownTables(missingBlankLine)).toBe(
      'Compare launchpads:\n\n| Venue | Quote |\n|---|---|\n| Jupiter | USDC |',
    );

    // Plain prose containing pipes without a GFM separator row stays untouched
    const proseWithPipes = 'Pick Jupiter | Bags.fm | Pump.fun and check `SOL | USDC` liquidity.';

    expect(normalizeMarkdownTables(proseWithPipes)).toBe(proseWithPipes);
  });

  test('parses complete unified 12-card payloads across all variants', () => {
    const samplePayloads = [
      { type: 'conversation' },
      {
        type: 'token_overview',
        name: 'Bonk',
        ticker: 'BONK',
        mintAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
        logoUrl: 'https://example.com/bonk.png',
        priceUsd: 0.000025,
        priceChange24h: 12.4,
        isVerified: true,
        securityLevel: 'verified',
        securityLabel: 'Verified token',
        alert: null,
        description: 'Solana meme coin.',
        aiReview: 'High liquidity.',
        marketCapUsd: 1_500_000_000,
        liquidityUsd: 24_000_000,
        volume24hUsd: 88_000_000,
        dexPaid: 'Yes',
        insidersPct: '5.2%',
        devHoldingsPct: '1.1%',
        top10HoldersPct: '20.0%',
        holderCount: '650000',
        audit: 'pass',
        websiteUrl: 'https://bonkcoin.com',
        twitterUrl: null,
        telegramUrl: null,
        chartData: [{ time: 1730000000, value: 0.000025 }],
      },
      {
        type: 'token_list',
        title: 'Trending Tokens',
        category: 'trending',
        tokens: [
          {
            name: 'Solana',
            ticker: 'SOL',
            mintAddress: 'So11111111111111111111111111111111111111112',
            logoUrl: null,
            priceUsd: 185.2,
            priceChange24h: 4.5,
            marketCapUsd: 90_000_000_000,
            volume24hUsd: 4_000_000_000,
            isVerified: true,
          },
        ],
      },
      {
        type: 'token_comparison',
        tokenA: {
          name: 'Solana',
          ticker: 'SOL',
          mintAddress: 'So11111111111111111111111111111111111111112',
          logoUrl: null,
          priceUsd: 185.2,
          priceChange24h: 4.5,
          marketCapUsd: 90_000_000_000,
          volume24hUsd: 4_000_000_000,
          liquidityUsd: 800_000_000,
          holderCount: '5000000',
          audit: 'pass',
        },
        tokenB: {
          name: 'Jupiter',
          ticker: 'JUP',
          mintAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
          logoUrl: null,
          priceUsd: 1.15,
          priceChange24h: 6.2,
          marketCapUsd: 1_500_000_000,
          volume24hUsd: 140_000_000,
          liquidityUsd: 42_000_000,
          holderCount: '420000',
          audit: 'pass',
        },
        winnerTicker: 'SOL',
        verdict: 'SOL has deeper liquidity.',
      },
      {
        type: 'portfolio_snapshot',
        totalValueUsd: 1200,
        change24hPct: 3.2,
        allocations: [],
        topMovers: [],
      },
      {
        type: 'wallet_preview',
        address: 'So11111111111111111111111111111111111111112',
        domainName: 'toly.sol',
        totalValueUsd: 5400,
        solBalance: 25,
        holdings: [],
        recentActivity: [],
      },
      {
        type: 'wallet_tx_history',
        walletAddress: 'So11111111111111111111111111111111111111112',
        transactions: [],
      },
      {
        type: 'nft_collection',
        name: 'Mad Lads',
        collectionSlug: 'mad-lads',
        bannerUrl: null,
        iconUrl: null,
        floorPriceSol: 42.5,
        floorPriceUsd: 7800,
        floorChange24hPct: 2.1,
        volume24hUsd: 120000,
        totalSupply: 10000,
      },
      {
        type: 'nft_item',
        name: 'Mad Lad #1',
        collectionName: 'Mad Lads',
        imageUrl: null,
        collectionIconUrl: null,
        mintAddress: 'So11111111111111111111111111111111111111112',
        floorPriceSol: 42.5,
        floorPriceUsd: 7800,
      },
      {
        type: 'swap_preview',
        inputMint: 'So11111111111111111111111111111111111111112',
        inputSymbol: 'SOL',
        inputLogoUrl: null,
        inputAmount: '1.0',
        outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        outputSymbol: 'USDC',
        outputLogoUrl: null,
        estimatedOutputAmount: '185.2',
        rateLabel: '1 SOL ≈ 185.20 USDC',
        slippageBps: 50,
        priceImpactPct: '0.02%',
        networkFeeLabel: 'Sponsored',
        routeLabel: 'Jupiter Swap v2',
      },
      {
        type: 'prediction_market',
        eventId: 'POLY-770451',
        title: 'Fed Decision in January?',
        imageUrl: null,
        category: 'economics',
        volumeUsd: '$17.2M',
        isLive: false,
        outcomes: [{ marketId: 'POLY-3215013', name: 'No change', probabilityPct: 84, yesCents: 84, noCents: 16 }],
      },
      {
        type: 'perp_market',
        marketSymbol: 'SOL-PERP',
        baseSymbol: 'SOL',
        logoUrl: null,
        markPriceUsd: 185.2,
        change24hPct: 4.5,
        fundingRatePct: 0.01,
        openInterestUsd: 45_000_000,
        maxLeverage: 20,
      },
      {
        type: 'transaction_receipt',
        signature: '5'.repeat(88),
        status: 'confirmed',
        txType: 'SWAP',
        description: 'Swapped 1 SOL for 185 USDC via Jupiter',
        protocol: 'Jupiter',
        feeSol: 0.000005,
        timestamp: 1_765_000_000,
        inputSymbol: 'SOL',
        inputAmount: '1',
        outputSymbol: 'USDC',
        outputAmount: '185',
        solscanUrl: 'https://solscan.io/tx/5',
      },
      {
        type: 'pnl_overview',
        walletAddress: 'So11111111111111111111111111111111111111112',
        timeframeLabel: '24h + On-Chain History',
        totalRealizedPnlUsd: 120.5,
        totalUnrealizedPnlUsd: 45.2,
        totalPnlUsd: 165.7,
        winRatePct: 66.7,
        totalTrades: 12,
        topPositions: [
          {
            symbol: 'BONK',
            mintAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
            logoUrl: null,
            pnlUsd: 165.7,
            pnlPct: 12.4,
            avgEntryUsd: 0.000021,
            currentPriceUsd: 0.000025,
            holdingValueUsd: 540,
          },
        ],
      },
      {
        type: 'token_launch',
        name: 'Seeker Cat',
        ticker: 'SCAT',
        description: 'Community launch preview.',
        platform: 'pump',
        imageUrl: 'https://example.com/scat.png',
        initialBuySol: 1.0,
        websiteUrl: 'https://example.com',
        twitterUrl: 'https://x.com/otaku_finance',
        telegramUrl: null,
        status: 'preview',
      },
      {
        type: 'social_feed',
        title: 'Latest Crypto & Solana News',
        sourceLabel: 'Live Crypto News',
        items: [
          {
            id: 'n1',
            title: 'Solana Seeker ships native AI tools',
            summary: 'Full non-custodial support.',
            author: 'CoinDesk',
            source: 'CoinDesk',
            url: 'https://example.com/news/1',
            publishedAt: '2026-12-16T12:00:00Z',
            imageUrl: null,
            sentiment: 'bullish',
          },
        ],
      },
      {
        type: 'tweet',
        id: '1899999999999',
        authorName: 'Otaku Finance',
        authorHandle: 'otaku_finance',
        authorAvatarUrl: 'https://example.com/avatar.png',
        verified: true,
        text: 'Solana Seeker AI voice mode is live.',
        createdAt: '2026-12-16T12:00:00Z',
        likes: 420,
        retweets: 69,
        replies: 15,
        tweetUrl: 'https://x.com/otaku_finance/status/1899999999999',
      },
      {
        type: 'limit_order',
        orderType: 'OCO (TP/SL)',
        orderKind: 'oco',
        inputSymbol: 'SOL',
        inputMint: 'So11111111111111111111111111111111111111112',
        outputSymbol: 'USDC',
        outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        amount: '2',
        totalValueUsd: 370,
        currentPriceUsd: 185,
        targetPriceLabel: 'TP $260 / SL $140',
        expiresInDays: 7,
        status: 'preview',
      },
      {
        type: 'dca_schedule',
        inputSymbol: 'USDC',
        inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        outputSymbol: 'SOL',
        outputMint: 'So11111111111111111111111111111111111111112',
        totalAmount: '500',
        orderAmount: '50',
        frequency: 'Every 1 day(s)',
        totalOrders: 10,
        completedOrders: 0,
        avgEntryPrice: 'Pending',
        nextExecution: 'On approval',
        status: 'preview',
      },
    ];

    for (const card of samplePayloads) {
      const json = JSON.stringify({ content: 'Rendered insight', card });
      const parsed = parseOtakuStructuredMessage(json, false);

      expect(parsed.content).toBe('Rendered insight');
      expect(parsed.card.type === card.type).toBe(true);
    }
  });

  test('supports backwards-compatible legacy token_info envelopes and blocks unsafe URLs', () => {
    const legacyJson = JSON.stringify({
      type: 'token_info',
      content: 'Legacy response',
      token: {
        name: 'Bonk',
        symbol: 'BONK',
        address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
        price: 0.00002,
      },
    });

    const parsed = parseOtakuStructuredMessage(legacyJson, false);

    expect(parsed.card.type).toBe('token_overview');
    expect(safeHttpsUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeHttpsUrl('http://insecure.example.com')).toBeUndefined();
    expect(safeHttpsUrl('https://solscan.io/token/SOL')).toBe('https://solscan.io/token/SOL');
  });

  test('validates cardLoadingSchema and Jupiter Studio tokenLaunchCardSchema with legacy backward-compatibility', () => {
    const loadingResult = cardLoadingSchema.safeParse({
      toolName: 'prepareTokenLaunch',
      cardType: 'token_launch',
      status: 'loading',
      label: 'Preparing Jupiter Studio launch...',
    });

    const readyResult = cardLoadingSchema.safeParse({
      toolName: 'getTokenDetails',
      cardType: 'token_overview',
      label: 'Token overview ready',
      status: 'ready',
    });

    const errorNftResult = cardLoadingSchema.safeParse({
      toolName: 'getNftItem',
      cardType: 'nft_item',
      label: 'Failed to load NFT',
      status: 'error',
    });

    expect(loadingResult.success).toBe(true);
    expect(readyResult.success).toBe(true);
    expect(errorNftResult.success).toBe(true);

    const studioLaunch = tokenLaunchCardSchema.parse({
      type: 'token_launch',
      name: 'Otaku Coin',
      ticker: 'OTAKU',
      description: 'Launched directly on Jupiter Studio.',
      imageUrl: 'https://example.com/otaku.png',
      platform: 'jupiter_studio',
      preset: 'meme',
      mintAddress: 'So11111111111111111111111111111111111111112',
      initialMarketCapUsd: 16000,
      migrationMarketCapUsd: 69000,
      antiSniping: true,
      feeBps: 100,
      isLpLocked: true,
      studioUrl: 'https://jup.ag/studio/So11111111111111111111111111111111111111112',
      websiteUrl: null,
      twitterUrl: null,
      telegramUrl: null,
      initialBuySol: null,
      status: 'ready',
    });

    expect(studioLaunch.platform).toBe('jupiter_studio');
    expect(studioLaunch.preset).toBe('meme');
    expect(studioLaunch.isLpLocked).toBe(true);

    const legacyLaunch = tokenLaunchCardSchema.parse({
      type: 'token_launch',
      name: 'Legacy Coin',
      ticker: 'LEG',
      description: 'Persisted before Jupiter Studio upgrade.',
      imageUrl: null,
      platform: 'pump',
      websiteUrl: null,
      twitterUrl: null,
      telegramUrl: null,
      initialBuySol: 0.5,
      status: 'preview',
    });

    expect(legacyLaunch.preset).toBeNull();
    expect(legacyLaunch.mintAddress).toBeNull();
    expect(legacyLaunch.initialMarketCapUsd).toBeNull();
    expect(legacyLaunch.migrationMarketCapUsd).toBeNull();
    expect(legacyLaunch.antiSniping).toBeNull();
    expect(legacyLaunch.feeBps).toBeNull();
    expect(legacyLaunch.isLpLocked).toBeNull();
    expect(legacyLaunch.studioUrl).toBeNull();

    const cleanupLoading = cardLoadingSchema.safeParse({
      toolName: 'scanWalletTokenAccounts',
      cardType: 'token_cleanup',
      label: 'Scanning token accounts...',
      status: 'loading',
    });

    expect(cleanupLoading.success).toBe(true);

    const parsedCleanup = tokenCleanupCardSchema.parse({
      type: 'token_cleanup',
      title: 'Reclaim SOL & Clean Wallet',
      mode: 'all',
      totalAccounts: 2,
      emptyAccountCount: 1,
      burnableAccountCount: 1,
      totalReclaimableSol: 0.004078,
      accounts: [
        {
          tokenAccount: '11111111111111111111111111111112',
          mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
          name: 'Bonk',
          ticker: 'BONK',
          logoUrl: null,
          balanceUi: 0,
          rawAmount: '0',
          decimals: 5,
          usdValue: 0,
          rentSol: 0.002039,
          tokenProgram: 'spl_token',
          isEmpty: true,
          canBurn: true,
          isFrozen: false,
          isWrappedSol: false,
          ineligibleReason: null,
        },
        {
          tokenAccount: '11111111111111111111111111111113',
          mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
          name: 'Jupiter',
          ticker: 'JUP',
          logoUrl: 'https://example.com/jup.png',
          balanceUi: 1.5,
          rawAmount: '1500000',
          decimals: 6,
          usdValue: 1.5,
          rentSol: 0.002039,
          tokenProgram: 'token_2022',
          isEmpty: false,
          canBurn: true,
          isFrozen: false,
          isWrappedSol: false,
          ineligibleReason: null,
        },
      ],
      selectedAccounts: ['11111111111111111111111111111112'],
      status: 'select',
    });

    expect(parsedCleanup.emptyAccountCount).toBe(1);
    expect(parsedCleanup.burnableAccountCount).toBe(1);
    expect(parsedCleanup.selectedAccounts).toEqual(['11111111111111111111111111111112']);
  });

  test('validates prediction_positions, perp_positions, and studio_fees cards plus loading skeletons', () => {
    const loadingCardTypes = ['prediction_positions', 'perp_positions', 'studio_fees'] as const;

    for (const cardType of loadingCardTypes) {
      const parsed = cardLoadingSchema.safeParse({
        toolName: `tool_${cardType}`,
        cardType,
        label: 'Loading...',
        status: 'loading',
      });

      expect(parsed.success).toBe(true);
    }

    const predictionPositions = otakuCardSchema.parse({
      type: 'prediction_positions',
      title: 'Prediction Positions',
      walletAddress: '11111111111111111111111111111112',
      totalValueUsd: 68.5,
      totalPnlUsd: 25.7,
      openCount: 2,
      claimableCount: 1,
      positions: [
        {
          positionPubkey: '11111111111111111111111111111113',
          marketId: 'BTC-100K',
          eventId: 'evt_btc',
          title: 'BTC above $100k?',
          imageUrl: 'https://example.com/btc.png',
          side: 'yes',
          shares: '50.00',
          valueUsd: 50,
          pnlUsd: 22.5,
          phase: 'resolved',
          claimable: true,
          claimed: false,
          canClose: false,
        },
      ],
    });

    expect(predictionPositions.type).toBe('prediction_positions');

    const perpPositions = otakuCardSchema.parse({
      type: 'perp_positions',
      title: 'Phoenix Perp Positions',
      walletAddress: '11111111111111111111111111111112',
      totalNotionalUsd: 828,
      totalUnrealizedPnlUsd: 63,
      openCount: 1,
      positions: [
        {
          id: 'SOL-long-0',
          symbol: 'SOL',
          side: 'long',
          sizeBase: 4.5,
          notionalUsd: 828,
          entryPrice: 170,
          markPrice: 184,
          unrealizedPnlUsd: 63,
          leverage: 5,
        },
      ],
    });

    expect(perpPositions.type).toBe('perp_positions');

    const studioFees = otakuCardSchema.parse({
      type: 'studio_fees',
      title: 'Jupiter Studio Creator Fees',
      mintAddress: '11111111111111111111111111111114',
      poolAddress: '11111111111111111111111111111115',
      tokenName: 'Otaku Coin',
      tokenSymbol: 'OTK',
      quoteSymbol: 'USDC',
      unclaimedRaw: '5000000',
      totalRaw: '25000000',
      unclaimedUi: 5,
      totalUi: 25,
      canClaim: true,
      status: 'ready',
    });

    expect(studioFees.type).toBe('studio_fees');

    const structuredPayload = JSON.stringify({
      content: 'Your unclaimed fees are ready to claim.',
      card: studioFees,
    });

    const parsedMessage = parseOtakuStructuredMessage(structuredPayload, false);

    expect(parsedMessage.card.type).toBe('studio_fees');
    expect(parsedMessage.content).toBe('Your unclaimed fees are ready to claim.');
  });

  test('validates backward-compatible limit_order/dca_schedule plus limit_orders_list & dca_orders_list cards', () => {
    const legacyLimitOrder = otakuCardSchema.parse({
      type: 'limit_order',
      orderType: 'Limit Buy',
      orderKind: 'single',
      inputSymbol: 'USDC',
      inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      outputSymbol: 'SOL',
      outputMint: 'So11111111111111111111111111111111111111112',
      amount: '25',
      totalValueUsd: 25,
      currentPriceUsd: 150,
      targetPriceLabel: '$120',
      expiresInDays: 7,
      status: 'preview',
    });

    expect(legacyLimitOrder.type).toBe('limit_order');

    if (legacyLimitOrder.type === 'limit_order') {
      expect(legacyLimitOrder.orderId).toBeNull();
      expect(legacyLimitOrder.requiresTriggerAuth).toBe(false);
    }

    const legacyDca = otakuCardSchema.parse({
      type: 'dca_schedule',
      inputSymbol: 'USDC',
      inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      outputSymbol: 'SOL',
      outputMint: 'So11111111111111111111111111111111111111112',
      totalAmount: '100',
      orderAmount: '20',
      frequency: 'Every 1 day',
      totalOrders: 5,
      completedOrders: 0,
      avgEntryPrice: 'Pending',
      nextExecution: 'On approval',
      status: 'preview',
    });

    expect(legacyDca.type).toBe('dca_schedule');

    if (legacyDca.type === 'dca_schedule') {
      expect(legacyDca.intervalSeconds).toBeNull();
      expect(legacyDca.requiresTriggerAuth).toBe(false);
    }

    for (const cardType of ['limit_orders_list', 'dca_orders_list'] as const) {
      expect(
        cardLoadingSchema.safeParse({
          toolName: `tool_${cardType}`,
          cardType,
          label: 'Loading...',
          status: 'loading',
        }).success,
      ).toBe(true);
    }

    const parsedLimitList = otakuCardSchema.parse({
      type: 'limit_orders_list',
      title: 'Open Limit Orders',
      walletAddress: '11111111111111111111111111111112',
      openCount: 1,
      requiresTriggerAuth: false,
      orders: [
        {
          orderId: 'order_price_1',
          orderType: 'single',
          orderState: 'active',
          inputSymbol: 'USDC',
          inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          outputSymbol: 'SOL',
          outputMint: 'So11111111111111111111111111111111111111112',
          remainingInputRaw: '25000000',
          triggerCondition: 'below',
          triggerPriceUsd: 120,
          expiresAtMs: null,
          fillPercent: 0,
        },
      ],
    });

    expect(parsedLimitList.type).toBe('limit_orders_list');

    const parsedDcaList = otakuCardSchema.parse({
      type: 'dca_orders_list',
      title: 'Active DCA Schedules',
      walletAddress: '11111111111111111111111111111112',
      activeCount: 1,
      requiresTriggerAuth: false,
      orders: [
        {
          orderId: 'order_dca_1',
          dcaMode: 'time_based',
          inputSymbol: 'USDC',
          inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          outputSymbol: 'SOL',
          outputMint: 'So11111111111111111111111111111111111111112',
          inputAmountInitialRaw: '100000000',
          amountPerRoundRaw: '20000000',
          frequencyLabel: 'Every 1 day',
          roundsFilled: 1,
          totalRounds: 5,
          fillPercent: 0.2,
          nextFillAt: '2026-12-18T00:00:00.000Z',
          displayState: 'Active',
        },
      ],
    });

    expect(parsedDcaList.type).toBe('dca_orders_list');
  });

  test('validates yield_opportunities, yield_positions, and cardLoadingSchema yield variants', () => {
    for (const cardType of ['yield_opportunities', 'yield_positions'] as const) {
      expect(
        cardLoadingSchema.safeParse({
          toolName: `tool_${cardType}`,
          cardType,
          label: 'Loading...',
          status: 'loading',
        }).success,
      ).toBe(true);
    }

    const parsedOpps = otakuCardSchema.parse({
      type: 'yield_opportunities',
      title: 'Solana Yield & Staking',
      subtitle: 'Staking · SOL',
      opportunities: [
        {
          id: 'solana-sol-native-multivalidator-staking',
          name: 'Solana Native Staking',
          providerId: 'solana-native',
          mechanicsType: 'staking',
          apyPct: 7.6,
          rateType: 'APY',
          tvlUsd: 1_250_000_000,
          tokenSymbol: 'SOL',
          tokenAddress: 'So11111111111111111111111111111111111111112',
          tokenLogoUri: 'https://yield.xyz/sol.png',
          logoUri: 'https://yield.xyz/native.png',
          canEnter: true,
          requiresValidatorSelection: true,
          cooldownDays: 2,
        },
      ],
    });

    expect(parsedOpps.type).toBe('yield_opportunities');

    const parsedPositions = otakuCardSchema.parse({
      type: 'yield_positions',
      title: 'Your Solana Yield Positions',
      walletAddress: '11111111111111111111111111111112',
      totalUsd: 450.25,
      positions: [
        {
          yieldId: 'solana-sol-native-multivalidator-staking',
          yieldName: 'Solana Native Staking',
          providerId: 'solana-native',
          balanceType: 'active',
          amount: '2.5',
          amountUsd: 450.25,
          apyPct: 7.6,
          isEarning: true,
          availableDate: null,
          tokenSymbol: 'SOL',
          tokenLogoUri: 'https://yield.xyz/sol.png',
          validatorAddress: '11111111111111111111111111111112',
          validatorName: 'Helius Validator',
          pendingActions: [
            {
              intent: 'claim',
              type: 'CLAIM_REWARDS',
              passthrough: 'cursor_123',
              amount: '0.042',
            },
          ],
        },
      ],
    });

    expect(parsedPositions.type).toBe('yield_positions');
  });

  test('passes pure AI SDK v7 Markdown (including inline braces and code blocks) untouched', () => {
    const pureMd =
      "I've pulled the live leaderboard.\n\n- **SOL (#1)** is up ~3.9% at ~$59.85 on **$1.79B** volume.\n- Config sample: `{ slippageBps: 50 }`";

    expect(parseOtakuStructuredMessage(pureMd, true)).toEqual({
      content: pureMd,
      card: { type: 'conversation' },
    });
    expect(parseOtakuStructuredMessage(pureMd, false)).toEqual({
      content: pureMd,
      card: { type: 'conversation' },
    });
  });

  test('unwraps multi-step leading prose followed by fenced ```json { content, card } without leaking raw JSON', () => {
    const step1 = 'Want me to audit a few?';

    const embeddedJson = JSON.stringify({
      content:
        "I've pulled the live Solana market-cap leaderboard for you — card below, in exact rank order.\n\nWhat stands out: **SOL (#1)** is up ~3.9% at ~$59.85 on **$1.79B** of 24h volume.",
      card: {
        type: 'token_list',
        title: 'Top 10 Solana Tokens by Market Cap',
        category: 'market_cap',
        tokens: [
          {
            name: 'Wrapped SOL',
            ticker: 'SOL',
            mintAddress: 'So11111111111111111111111111111111111111112',
            logoUrl: 'https://static.datapi.jup.ag/token-icons/sol.webp',
            priceUsd: 59.85,
            priceChange24h: 3.88,
            marketCapUsd: 35_653_654_007,
            volume24hUsd: 1_790_632_809,
            isVerified: true,
          },
        ],
      },
    });

    const combined = `${step1}\`\`\`json ${embeddedJson}\`\`\``;

    // Early streaming stub before "content": arrives
    expect(parseOtakuStructuredMessage(`${step1}\`\`\`json {`, true).content).toBe(step1);

    // Mid-stream partial JSON inside Step 2
    const midStream = parseOtakuStructuredMessage(combined.slice(0, 140), true);
    expect(midStream.content).toContain(step1);
    expect(midStream.content).toContain("I've pulled the live Solana");
    expect(midStream.content).not.toContain('```json');
    expect(midStream.content).not.toContain('"content"');

    // Completed stream extracts both clean multi-paragraph Markdown AND the token_list card
    const completed = parseOtakuStructuredMessage(combined, false);
    expect(completed.content).toBe(
      "Want me to audit a few?\n\nI've pulled the live Solana market-cap leaderboard for you — card below, in exact rank order.\n\nWhat stands out: **SOL (#1)** is up ~3.9% at ~$59.85 on **$1.79B** of 24h volume.",
    );
    expect(completed.card.type).toBe('token_list');

    if (completed.card.type === 'token_list') {
      expect(completed.card.tokens[0]?.ticker).toBe('SOL');
    }
  });

  test('escapes crypto approximation tildes (~3.9%, ~$59.85) without altering ~~strikethrough~~ or code spans', () => {
    const input =
      'SOL is up ~3.9% at ~$59.85 (not ~~$70~~) with `~100ms` latency and ```\n~raw~\n```';

    expect(escapeApproxTildesForMarkdown(input)).toBe(
      'SOL is up \\~3.9% at \\~$59.85 (not ~~$70~~) with `~100ms` latency and ```\n~raw~\n```',
    );
  });
});
