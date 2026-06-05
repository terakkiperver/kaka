import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

const VENI_STROKE = '#03594D';
const VENI_PATHS = [
  'M93.2321 37.0719L65.0721 107.088H35.1201L6.96009 37.0719H36.6561L50.7361 74.5759L65.8401 37.0719H93.2321Z',
  'M134.832 86.9919C137.904 86.9919 140.464 86.6079 142.512 85.8399C144.645 85.0719 146.949 83.7492 149.424 81.8719L164.528 97.1039C157.531 104.613 147.333 108.368 133.936 108.368C125.488 108.368 118.064 106.832 111.664 103.76C105.264 100.603 100.315 96.2506 96.8161 90.7039C93.3174 85.1572 91.5681 78.9279 91.5681 72.0159C91.5681 65.0186 93.3174 58.7892 96.8161 53.3279C100.315 47.7812 105.093 43.4719 111.152 40.3999C117.296 37.3279 124.165 35.7919 131.76 35.7919C138.672 35.7919 145.029 37.1999 150.832 40.0159C156.635 42.7466 161.243 46.8426 164.656 52.3039C168.069 57.6799 169.776 64.1226 169.776 71.6319L121.904 80.8479C124.037 84.9439 128.347 86.9919 134.832 86.9919ZM131.888 55.5039C128.56 55.5039 125.829 56.4852 123.696 58.4479C121.648 60.4106 120.411 63.3119 119.984 67.1519L142.384 62.7999C141.616 60.5812 140.293 58.8319 138.416 57.5519C136.624 56.1866 134.448 55.5039 131.888 55.5039Z',
  'M227.045 35.7919C235.664 35.7919 242.576 38.3946 247.781 43.5999C253.072 48.8052 255.717 56.6559 255.717 67.1519V107.088H226.789V72.1439C226.789 64.1226 223.93 60.1119 218.213 60.1119C214.97 60.1119 212.325 61.2639 210.277 63.5679C208.314 65.7866 207.333 69.3279 207.333 74.1919V107.088H178.405V37.0719H205.925V43.9839C208.656 41.2532 211.813 39.2052 215.397 37.8399C218.981 36.4746 222.864 35.7919 227.045 35.7919Z',
  'M267.78 37.0719H296.708V107.088H267.78V37.0719ZM282.244 31.4399C277.039 31.4399 272.815 30.0746 269.572 27.3439C266.415 24.5279 264.836 20.9866 264.836 16.7199C264.836 12.4532 266.415 8.95455 269.572 6.22388C272.815 3.40789 277.039 1.99989 282.244 1.99989C287.535 1.99989 291.759 3.32255 294.916 5.96789C298.073 8.61322 299.652 12.0266 299.652 16.2079C299.652 20.6452 298.073 24.3146 294.916 27.2159C291.759 30.0319 287.535 31.4399 282.244 31.4399Z',
];
const VENI_FILLS = ['#FCCDDC', '#FFFF95', '#FEC067', '#83EEA6'] as const;

const VIEWBOX_W = 302;
const VIEWBOX_H = 115;

/** AuthScreen — tam wordmark genişliği (yükseklik viewBox oranından) */
export const VENI_LOGO_WIDTH_AUTH = 180;

/** Home / Onboarding — Auth ile aynı SVG, daha küçük ölçek */
export const VENI_LOGO_WIDTH_COMPACT = 74;
export const VENI_LOGO_HEIGHT_COMPACT = Math.round((VENI_LOGO_WIDTH_COMPACT * VIEWBOX_H) / VIEWBOX_W);

type Props = {
  /** Outer wrapper style (e.g. absolute position) */
  style?: StyleProp<ViewStyle>;
  /** Render width; height defaults from aspect ratio if omitted */
  width?: number;
  height?: number;
  /**
   * `false` (default): AuthScreen gibi yatay padding.
   * `true`: Home / Onboarding üst köşe — ek padding yok.
   */
  compact?: boolean;
};

/**
 * “veni” wordmark — AuthScreen ile aynı çift katmanlı SVG (gölge + stroke).
 */
export default function VeniLogo({
  style,
  width = VENI_LOGO_WIDTH_AUTH,
  height: heightProp,
  compact = false,
}: Props) {
  const w = width;
  const h = heightProp ?? Math.round((w * VIEWBOX_H) / VIEWBOX_W);
  const scale = w / VENI_LOGO_WIDTH_AUTH;
  const shadowTop = 4 * scale;
  const shadowLeft = -4 * scale;

  return (
    <View style={[styles.veniLogo, compact && styles.veniLogoCompact, style]}>
      <View style={styles.veniLogoInner}>
        <Svg
          width={w}
          height={h}
          viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
          fill="none"
          style={[styles.veniLogoShadow, { top: shadowTop, left: shadowLeft }]}
        >
          {VENI_PATHS.map((d, i) => (
            <G key={`s-${i}`}>
              <Path d={d} fill={VENI_STROKE} opacity={1} />
            </G>
          ))}
        </Svg>
        <Svg width={w} height={h} viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`} fill="none">
          {VENI_PATHS.map((d, i) => (
            <G key={`f-${i}`}>
              <Path
                d={d}
                fill={VENI_FILLS[i]}
                stroke={VENI_STROKE}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            </G>
          ))}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  veniLogo: {
    paddingHorizontal: 12,
    overflow: 'visible',
  },
  veniLogoCompact: {
    paddingHorizontal: 0,
  },
  veniLogoInner: {
    position: 'relative',
  },
  veniLogoShadow: {
    position: 'absolute',
  },
});
