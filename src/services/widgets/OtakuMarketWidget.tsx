import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type OtakuMarketWidgetProps, WIDGET_NAME } from './widgetTypes';

const INITIAL_WIDGET_PROPS: OtakuMarketWidgetProps = {
  title: 'Top Memes',
  themeMode: 'auto',
  actionLabel: '+ Open',
  actionUrl: 'otakufinance://discover',
  emptyTitle: 'No tokens yet',
  emptySubtitle: 'Open Otaku to load live market prices.',
  items: [],
};

const OtakuMarketWidget = (props: OtakuMarketWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  const isDark =
    props.themeMode === 'dark'
      ? true
      : props.themeMode === 'light'
        ? false
        : environment.colorScheme !== 'light';

  const cardBg = isDark ? '#1A1A1A' : '#FFFFFF';
  const rowBg = isDark ? '#242424' : '#F6F7F9';
  const primaryText = isDark ? '#FFFFFF' : '#111318';
  const secondaryText = isDark ? '#9CA3AF' : '#6B7280';
  const positiveBg = isDark ? '#143524' : '#DCFCE7';
  const positiveText = isDark ? '#3DD68C' : '#15803D';
  const negativeBg = isDark ? '#3A1B1D' : '#FEE2E2';
  const negativeText = isDark ? '#FF6B6B' : '#B91C1C';
  const accentBg = '#FF383C';
  const accentText = '#FFFFFF';

  const items = Array.isArray(props.items) ? props.items : [];

  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background(cardBg),
        cornerRadius(24),
        paddingAll(14),
      ]}
    >
      {/* Header Row */}
      <Box modifiers={[fillMaxWidth(), padding(0, 0, 0, 10)]}>
        <Box contentAlignment="centerStart" modifiers={[fillMaxWidth()]}>
          <Text
            color={primaryText}
            maxLines={1}
            style={{ fontSize: 15, fontWeight: 'bold' }}
          >
            {props.title}
          </Text>
        </Box>

        <Box contentAlignment="centerEnd" modifiers={[fillMaxWidth()]}>
          <Box
            contentAlignment="center"
            modifiers={[
              background(accentBg),
              cornerRadius(14),
              padding(10, 5, 10, 5),
              openURL(props.actionUrl),
            ]}
          >
            <Text
              color={accentText}
              maxLines={1}
              style={{ fontSize: 11, fontWeight: 'bold' }}
            >
              {props.actionLabel}
            </Text>
          </Box>
        </Box>
      </Box>

      {/* Token List or Empty State */}
      {items.length === 0 ? (
        <Box
          contentAlignment="center"
          modifiers={[
            fillMaxSize(),
            background(rowBg),
            cornerRadius(16),
            paddingAll(14),
            openURL(props.actionUrl),
          ]}
        >
          <Column horizontalAlignment="center">
            <Text
              color={primaryText}
              maxLines={1}
              style={{ fontSize: 13, fontWeight: 'bold', textAlign: 'center' }}
            >
              {props.emptyTitle}
            </Text>
            <Spacer modifiers={[height(4)]} />
            <Text
              color={secondaryText}
              maxLines={2}
              style={{ fontSize: 11, fontWeight: 'normal', textAlign: 'center' }}
            >
              {props.emptySubtitle}
            </Text>
          </Column>
        </Box>
      ) : (
        <Column modifiers={[fillMaxWidth()]}>
          {items.map((item, idx) => {
            const pillBg = item.isPositive ? positiveBg : negativeBg;
            const pillFg = item.isPositive ? positiveText : negativeText;
            const isLast = idx === items.length - 1;

            return (
              <Column key={item.id} modifiers={[fillMaxWidth(), padding(0, 0, 0, isLast ? 0 : 6)]}>
                <Box
                  modifiers={[
                    fillMaxWidth(),
                    background(rowBg),
                    cornerRadius(14),
                    padding(12, 9, 12, 9),
                    openURL(item.deepLink),
                  ]}
                >
                  <Box contentAlignment="centerStart" modifiers={[fillMaxWidth()]}>
                    <Column>
                      <Text
                        color={primaryText}
                        maxLines={1}
                        style={{ fontSize: 13, fontWeight: 'bold' }}
                      >
                        {item.symbol}
                      </Text>
                      <Text
                        color={secondaryText}
                        maxLines={1}
                        style={{ fontSize: 11, fontWeight: 'normal' }}
                      >
                        {item.name}
                      </Text>
                    </Column>
                  </Box>

                  <Box contentAlignment="centerEnd" modifiers={[fillMaxWidth()]}>
                    <Row verticalAlignment="center">
                      <Text
                        color={primaryText}
                        maxLines={1}
                        style={{ fontSize: 13, fontWeight: 'bold' }}
                      >
                        {item.priceText}
                      </Text>
                      <Spacer modifiers={[width(8)]} />
                      <Box
                        contentAlignment="center"
                        modifiers={[
                          background(pillBg),
                          cornerRadius(8),
                          padding(7, 4, 7, 4),
                        ]}
                      >
                        <Text
                          color={pillFg}
                          maxLines={1}
                          style={{ fontSize: 11, fontWeight: 'bold' }}
                        >
                          {item.changeText}
                        </Text>
                      </Box>
                    </Row>
                  </Box>
                </Box>
              </Column>
            );
          })}
        </Column>
      )}
    </Column>
  );
};

export default createWidget<OtakuMarketWidgetProps>(
  WIDGET_NAME,
  OtakuMarketWidget,
  INITIAL_WIDGET_PROPS,
);
