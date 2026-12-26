import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSharedValue, withDelay, withTiming, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Wipe, timing, useEntranceDelay, useReducedMotion } from '@/components/motion';

/** The drawing's own units; it's as wide as its place and as tall as that gives. */
const WIDTH = 320;
const NODE = 8;
const GAP = 5;
const RADIUS = 2;

/** How much of the money goes to each side. */
const FLOWS = [
  { color: 'blue', size: 30 },
  { color: 'amber', size: 18 },
  { color: 'pink', size: 11 },
  { color: 'purple', size: 8 },
  { color: 'savings', size: 17 },
] as const;

const TOTAL = FLOWS.reduce((sum, flow) => sum + flow.size, 0);
const HEIGHT = TOTAL + GAP * (FLOWS.length - 1);
/** Income comes in at the middle of what it splits into. */
const TOP = (HEIGHT - TOTAL) / 2;

const bands = FLOWS.map((flow, index) => {
  const before = FLOWS.slice(0, index).reduce((sum, other) => sum + other.size, 0);
  const from = TOP + before;
  const to = before + GAP * index;
  const [left, right, middle] = [NODE, WIDTH - NODE, WIDTH / 2];
  return {
    ...flow,
    to,
    path:
      `M${left} ${from}C${middle} ${from} ${middle} ${to} ${right} ${to}V${to + flow.size}` +
      `C${middle} ${to + flow.size} ${middle} ${from + flow.size} ${left} ${from + flow.size}Z`,
  };
});

/**
 * Domfin's own chart with nothing written on it: what comes in, and where it
 * goes, drawn left to right like in Cash flow. Only to look at.
 */
export function FlowArt() {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const delay = useEntranceDelay();
  const [width, setWidth] = useState(0);
  const reveal = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    reveal.value = reduced ? 1 : withDelay(delay, withTiming(1, timing('draw')), ReduceMotion.Never);
  }, [reduced, delay, reveal]);

  return (
    <View
      style={styles.art}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 ? (
        <Wipe reveal={reveal} width={width}>
          <Svg width={width} height={(width * HEIGHT) / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            {bands.map((band) => (
              <Path key={band.color} d={band.path} fill={theme.colors.chart[band.color]} fillOpacity={0.25} />
            ))}
            <Rect x={0} y={TOP} width={NODE} height={TOTAL} rx={RADIUS} fill={theme.colors.chart.income} />
            {bands.map((band) => (
              <Rect
                key={band.color}
                x={WIDTH - NODE}
                y={band.to}
                width={NODE}
                height={band.size}
                rx={RADIUS}
                fill={theme.colors.chart[band.color]}
              />
            ))}
          </Svg>
        </Wipe>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create(() => ({
  art: {
    aspectRatio: WIDTH / HEIGHT,
  },
}));
