import React, { useRef, useEffect, useState, type Ref } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Platform,
  LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export type LibrarySourceValue = 'created' | 'ready';

const TRACK_HEIGHT = 38;
/** Visible track width (Figma) */
const TRACK_WIDTH = 96;
/** Yatay elips düğme (daire değil) */
const KNOB_W = 40;
const KNOB_H = 30;
const TRACK_PADDING = 4;
/** `trackFront.borderWidth` — mutlak konum ve travel iç alan (border içi) ile hesaplanır */
const TRACK_BORDER = 1;
/** Mint track (Figma neubrutalist switch) */
const TRACK_MINT = '#82E9AA';
const TEAL = '#03594D';
/** Veni token + alev — `VeniToken` / header chip palette */
const VENI_GOLD = '#FED84D';
const VENI_GOLD_SOFT = '#E8C85C';
const VENI_AMBER = '#FEC067';
const VENI_FLAME = '#DF6E3E';
/** VENI_FLAME’in koyusu — stretch+veni Premium: track gölge + border */
const VENI_FLAME_SHADOW = '#8A3D24';
const VENI_EMBER = '#C73E1D';
/** Premium knob (1-b) — koyu ama daha yumuşak kahve */
const VENI_KNOB_DARK = '#2C1810';
/** Pasif “Standart” etiketi — gradient üzerinde okunur koyu ton */
const VENI_LABEL_INACTIVE = '#2B1710';

const TRACK_INNER_W = TRACK_WIDTH - 2 * TRACK_BORDER;
const TRACK_INNER_H = TRACK_HEIGHT - 2 * TRACK_BORDER;
/** Dikey: iç yükseklik − knob (border dahil dış boyut) */
const KNOB_TOP = (TRACK_INNER_H - KNOB_H) / 2;

/** Story reader autoplay — same height as portrait play button (30). */
const COMPACT_TRACK_HEIGHT = 30;
const COMPACT_TRACK_WIDTH = 72;
const COMPACT_KNOB_W = 28;
const COMPACT_KNOB_H = 22;
const COMPACT_TRACK_PADDING = 3;

type ToggleSize = 'default' | 'compact';

function toggleMetrics(size: ToggleSize) {
  if (size === 'compact') {
    const innerH = COMPACT_TRACK_HEIGHT - 2 * TRACK_BORDER;
    return {
      trackHeight: COMPACT_TRACK_HEIGHT,
      trackWidth: COMPACT_TRACK_WIDTH,
      knobW: COMPACT_KNOB_W,
      knobH: COMPACT_KNOB_H,
      trackPadding: COMPACT_TRACK_PADDING,
      knobTop: (innerH - COMPACT_KNOB_H) / 2,
      trackInnerW: COMPACT_TRACK_WIDTH - 2 * TRACK_BORDER,
      trackInnerH: innerH,
      shadowTop: 3,
      shadowPadLeft: 2,
      shadowPadBottom: 3,
      labelFontSize: 9,
      labelLineHeight: COMPACT_TRACK_HEIGHT,
      sectionTitleFontSize: 13,
      sectionTitleLineHeight: 18,
      wrapGap: 8,
      wrapPadH: 0,
    };
  }
  return {
    trackHeight: TRACK_HEIGHT,
    trackWidth: TRACK_WIDTH,
    knobW: KNOB_W,
    knobH: KNOB_H,
    trackPadding: TRACK_PADDING,
    knobTop: KNOB_TOP,
    trackInnerW: TRACK_INNER_W,
    trackInnerH: TRACK_INNER_H,
    shadowTop: 5,
    shadowPadLeft: 3,
    shadowPadBottom: 5,
    labelFontSize: 11,
    labelLineHeight: TRACK_HEIGHT,
    sectionTitleFontSize: 17,
    sectionTitleLineHeight: 24,
    wrapGap: 12,
    wrapPadH: 26,
  };
}

/** `inline`: kütüphane (toggle solda, yazı sağda). `stacked`: masal formları — toggle ortada, yazı altında ortalı. */
export type LibrarySourceToggleLayout = 'inline' | 'stacked';

type Props = {
  value: LibrarySourceValue;
  onChange: (next: LibrarySourceValue) => void;
  /** Section heading — changes with `value` (pass from screen). Opsiyonel; verilmezse metin render edilmez. */
  sectionTitle?: string;
  /** Varsayılan kalın; `medium` = seslendirme kapalı gibi ikincil satırlar için. */
  sectionTitleWeight?: 'bold' | 'medium';
  layout?: LibrarySourceToggleLayout;
  /** Track içinde gösterilecek ON tarafı etiketi (ör. "var") */
  onLabel?: string;
  /** Track içinde gösterilecek OFF tarafı etiketi (ör. "yok") */
  offLabel?: string;
  /**
   * `veni`: `ready` (ör. Premium) iken track Veni/alev gradient’e animasyonla geçer; `mint` tüm ekranlarda eski stil.
   */
  trackTone?: 'mint' | 'veni';
  /** Track container'ı parent genişliğine yayar; sabit TRACK_WIDTH kullanılmaz. */
  stretch?: boolean;
  /**
   * Satır içi switch için `accessibilityState.checked`: `value` bu değere eşitse true.
   * Varsayılan `'ready'`. Bir ekranda birincil mod `created` (ör. ninniler solda) ise `'created'` verin.
   */
  accessibilityCheckedValue?: LibrarySourceValue;
  /** `compact`: play-button height (30px) — story reader autoplay. */
  size?: ToggleSize;
  /** Track fill when ON; defaults to mint (`#82E9AA`). */
  trackOnColor?: string;
  /** Optional ref for coach-mark spotlight — measures the switch track only, not section title. */
  toggleRef?: Ref<View>;
};

/**
 * Single-pill switch: mint track, #03594D sliding knob, hard-offset shadow (Figma 1009-1461).
 */
export default function LibrarySourceToggle({
  value,
  onChange,
  sectionTitle,
  sectionTitleWeight = 'bold',
  layout = 'inline',
  onLabel,
  offLabel,
  trackTone = 'mint',
  stretch = false,
  accessibilityCheckedValue = 'ready',
  size = 'default',
  trackOnColor,
  toggleRef,
}: Props) {
  const m = toggleMetrics(size);
  const trackFillColor =
    trackOnColor != null
      ? value === 'ready'
        ? trackOnColor
        : TRACK_MINT
      : TRACK_MINT;
  const [trackInnerW, setTrackInnerW] = useState(0);
  const slide = useRef(new Animated.Value(value === 'ready' ? 1 : 0)).current;
  const labelOpacity = useRef(new Animated.Value(1)).current;
  const labelTranslateY = useRef(new Animated.Value(0)).current;
  const labelAnimPrimed = useRef(false);

  /** `onLayout` dış genişlik verir; knob hareketi border içi genişliğe göre olmalı */
  const innerW =
    trackInnerW > 0 ? trackInnerW - 2 * TRACK_BORDER : m.trackInnerW;
  const knobTravel = Math.max(0, innerW - m.trackPadding * 2 - m.knobW);

  useEffect(() => {
    Animated.spring(slide, {
      toValue: value === 'ready' ? 1 : 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [value, slide]);

  const stacked = layout === 'stacked';

  /** Kütüphane (inline) + masal (stacked): başlık metni value değişince fade + hafif kayma */
  useEffect(() => {
    if (!labelAnimPrimed.current) {
      labelAnimPrimed.current = true;
      return;
    }
    labelOpacity.setValue(0);
    labelTranslateY.setValue(6);
    Animated.parallel([
      Animated.spring(labelOpacity, {
        toValue: 1,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.spring(labelTranslateY, {
        toValue: 0,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [value]);

  const knobTx = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [0, knobTravel],
  });

  /** onLabel (sol): knob sağa geçince görünür */
  const onLabelOpacity = slide.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });
  /** offLabel (sağ): knob solda iken görünür */
  const offLabelOpacity = slide.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 0],
  });

  const veniMintLayerOpacity = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const veniFlameLayerOpacity = slide;
  const titleTealOpacity =
    trackTone === 'veni'
      ? Animated.multiply(
          labelOpacity,
          slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
        )
      : labelOpacity;
  const titleVeniOpacity =
    trackTone === 'veni' ? Animated.multiply(labelOpacity, slide) : null;

  const onTrackLayout = (e: LayoutChangeEvent) => {
    setTrackInnerW(e.nativeEvent.layout.width);
  };

  const toggle = () => {
    onChange(value === 'ready' ? 'created' : 'ready');
  };

  // ─── Stretch render: StoryLengthSlider ile aynı görünüm (2 pozisyon) ──────
  if (stretch) {
    const innerWStretch = Math.max(0, trackInnerW - 2 * TRACK_BORDER);
    const segW = innerWStretch > 0 ? innerWStretch / 2 : 0;
    const knobWStretch = Math.max(0, segW - 2 * TRACK_PADDING);

    const knobTxStretch = slide.interpolate({
      inputRange: [0, 1],
      outputRange: [0, segW],
    });

    const SEGMENTS: Array<{ key: LibrarySourceValue; label: string }> = [
      { key: 'created', label: offLabel ?? 'Yok' },
      { key: 'ready',   label: onLabel  ?? 'Var' },
    ];

    return (
      <View style={sStyles.wrap}>
        <View style={sStyles.trackOuter}>
          <View
            style={[
              sStyles.trackShadow,
              trackTone === 'veni' && value === 'ready' && sStyles.trackShadowVeniFlame,
            ]}
          />
          <View
            style={[
              sStyles.trackFront,
              trackTone === 'veni' && sStyles.sTrackFrontVeni,
              trackTone === 'veni' && value === 'ready' && sStyles.trackFrontBorderVeniFlame,
            ]}
            onLayout={onTrackLayout}
          >
            {trackTone === 'veni' ? (
              <View style={sStyles.sTrackFillUnderlay} pointerEvents="none">
                <Animated.View
                  style={[
                    sStyles.sTrackFillLayer,
                    { opacity: veniMintLayerOpacity, backgroundColor: TRACK_MINT },
                  ]}
                />
                <Animated.View
                  style={[sStyles.sTrackFillLayer, { opacity: veniFlameLayerOpacity }]}
                  pointerEvents="none"
                >
                  <LinearGradient
                    colors={[VENI_EMBER, VENI_FLAME, VENI_GOLD]}
                    locations={[0, 0.2, 1]}
                    start={{ x: 0, y: 1 }}
                    end={{ x: 1, y: 0.12 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>
            ) : null}
            {knobWStretch > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  sStyles.knob,
                  trackTone === 'veni' && value === 'ready' && sStyles.knobVeniPremium,
                  { width: knobWStretch, transform: [{ translateX: knobTxStretch }] },
                ]}
              />
            )}
            <View style={sStyles.labelsRow} pointerEvents="box-none">
              {SEGMENTS.map((seg, i) => {
                const active = (value === 'ready' ? 1 : 0) === i;
                const isVeni = trackTone === 'veni';
                const activeVeniPremium = isVeni && active && value === 'ready';
                const inactiveOnWarmTrack = isVeni && value === 'ready' && !active;
                return (
                  <Pressable
                    key={seg.key}
                    style={sStyles.labelHit}
                    onPress={() => { if (value !== seg.key) onChange(seg.key); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={seg.label}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        sStyles.labelText,
                        active && sStyles.labelTextActive,
                        inactiveOnWarmTrack && sStyles.labelTextOnWarmBg,
                        activeVeniPremium && sStyles.labelTextActiveVeni,
                      ]}
                    >
                      {seg.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <View
      style={[
        styles.wrap,
        stacked && styles.wrapStacked,
        stretch && styles.wrapStretch,
        { gap: m.wrapGap, paddingHorizontal: stretch ? 0 : m.wrapPadH },
      ]}
    >
      {/* Entire track is one press target — mint area, knob, and shadow stack */}
      <Pressable
        ref={toggleRef}
        style={({ pressed }) => [
          styles.trackStackOuter,
          stacked && styles.trackStackOuterStacked,
          stretch && styles.trackStackOuterStretch,
          { paddingLeft: m.shadowPadLeft, paddingBottom: m.shadowPadBottom },
          pressed && styles.trackPressed,
        ]}
        onPress={toggle}
        accessibilityRole="switch"
        accessibilityState={{ checked: value === accessibilityCheckedValue }}
        hitSlop={8}
      >
        <View
          style={[
            styles.trackShadow,
            stretch && styles.trackShadowStretch,
            {
              top: m.shadowTop,
              width: stretch ? undefined : m.trackWidth,
              height: m.trackHeight,
              borderRadius: m.trackHeight / 2,
            },
          ]}
        />
        <View
          style={[
            styles.trackFront,
            stretch && styles.trackFrontStretch,
            trackTone === 'veni' && styles.trackFrontVeni,
            {
              width: stretch ? undefined : m.trackWidth,
              height: m.trackHeight,
              borderRadius: m.trackHeight / 2,
              backgroundColor: trackTone === 'veni' ? 'transparent' : trackFillColor,
            },
          ]}
          onLayout={onTrackLayout}
        >
          {trackTone === 'veni' ? (
            <View style={styles.trackFillUnderlay} pointerEvents="none">
              <Animated.View
                style={[
                  styles.trackFillLayer,
                  { opacity: veniMintLayerOpacity, backgroundColor: TRACK_MINT },
                ]}
              />
              <Animated.View style={[styles.trackFillLayer, { opacity: veniFlameLayerOpacity }]} pointerEvents="none">
                <LinearGradient
                  colors={[VENI_EMBER, VENI_FLAME, VENI_AMBER, VENI_GOLD]}
                  locations={[0, 0.2, 0.55, 1]}
                  start={{ x: 0, y: 1 }}
                  end={{ x: 1, y: 0.12 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>
          ) : null}
          {onLabel && (
            <Animated.Text
              style={[
                styles.trackLabel,
                styles.trackLabelLeft,
                {
                  opacity: onLabelOpacity,
                  fontSize: m.labelFontSize,
                  lineHeight: m.labelLineHeight,
                },
              ]}
              pointerEvents="none"
            >
              {onLabel}
            </Animated.Text>
          )}
          {offLabel && (
            <Animated.Text
              style={[
                styles.trackLabel,
                styles.trackLabelRight,
                {
                  opacity: offLabelOpacity,
                  fontSize: m.labelFontSize,
                  lineHeight: m.labelLineHeight,
                },
              ]}
              pointerEvents="none"
            >
              {offLabel}
            </Animated.Text>
          )}
          <Animated.View
            style={[
              styles.knob,
              {
                left: m.trackPadding,
                top: m.knobTop,
                width: m.knobW,
                height: m.knobH,
                borderRadius: m.knobH / 2,
                transform: [{ translateX: knobTx }],
              },
            ]}
            pointerEvents="none"
          />
        </View>
      </Pressable>

      {sectionTitle != null && (
        trackTone === 'veni' && titleVeniOpacity != null ? (
          <View style={[styles.sectionTitleVeniWrap, stacked && styles.sectionTitleVeniWrapStacked]}>
            <Animated.Text
              style={[
                styles.sectionTitle,
                stacked && styles.sectionTitleStacked,
                sectionTitleWeight === 'medium' && styles.sectionTitleMedium,
                {
                  opacity: titleTealOpacity,
                  transform: [{ translateY: labelTranslateY }],
                  fontSize: m.sectionTitleFontSize,
                  lineHeight: m.sectionTitleLineHeight,
                },
              ]}
              numberOfLines={2}
            >
              {sectionTitle}
            </Animated.Text>
            <Animated.Text
              style={[
                styles.sectionTitle,
                styles.sectionTitleVeni,
                stacked && styles.sectionTitleStacked,
                sectionTitleWeight === 'medium' && styles.sectionTitleMedium,
                {
                  opacity: titleVeniOpacity,
                  transform: [{ translateY: labelTranslateY }],
                  fontSize: m.sectionTitleFontSize,
                  lineHeight: m.sectionTitleLineHeight,
                },
              ]}
              numberOfLines={2}
            >
              {sectionTitle}
            </Animated.Text>
          </View>
        ) : (
          <Animated.Text
            style={[
              styles.sectionTitle,
              stacked && styles.sectionTitleStacked,
              sectionTitleWeight === 'medium' && styles.sectionTitleMedium,
              {
                opacity: labelOpacity,
                transform: [{ translateY: labelTranslateY }],
                fontSize: m.sectionTitleFontSize,
                lineHeight: m.sectionTitleLineHeight,
              },
            ]}
            numberOfLines={2}
          >
            {sectionTitle}
          </Animated.Text>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 26,
    marginBottom: 0,
    gap: 12,
  },
  wrapStacked: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    flex: 1,
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 17,
    color: TEAL,
    letterSpacing: -0.2,
    textAlign: 'left',
    lineHeight: 24,
  },
  sectionTitleStacked: {
    flex: 0,
    width: '100%',
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  sectionTitleMedium: {
    fontFamily: 'MontserratAlternates_500Medium',
  },
  trackStackOuter: {
    paddingLeft: 3,
    paddingBottom: 5,
    flexShrink: 0,
  },
  trackStackOuterStacked: {
    alignSelf: 'center',
  },
  trackStackOuterStretch: {
    alignSelf: 'stretch',
    flexShrink: 1,
    flexGrow: 1,
  },
  wrapStretch: {
    paddingHorizontal: 0,
  },
  trackPressed: {
    opacity: 0.92,
  },
  /** Hard shadow — offset down/right of track (neo depth) */
  trackShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: TEAL,
  },
  trackShadowStretch: {
    width: undefined,
    right: 0,
  },
  trackFrontStretch: {
    width: undefined,
    alignSelf: 'stretch',
  },
  trackFront: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: TRACK_MINT,
    borderWidth: TRACK_BORDER,
    borderColor: TEAL,
    justifyContent: 'center',
    overflow: 'visible',
  },
  trackFrontVeni: {
    backgroundColor: 'transparent',
  },
  trackFillUnderlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'hidden',
    zIndex: 0,
  },
  trackFillLayer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: 'hidden',
  },
  trackLabel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 1,
    textAlignVertical: 'center',
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 11,
    color: TEAL,
    includeFontPadding: false,
    lineHeight: TRACK_HEIGHT,
  },
  trackLabelLeft: {
    left: 8,
  },
  trackLabelRight: {
    right: 8,
  },
  sectionTitleVeniWrap: {
    flex: 1,
    position: 'relative',
  },
  sectionTitleVeniWrapStacked: {
    flex: 0,
    width: '100%',
    alignSelf: 'stretch',
  },
  sectionTitleVeni: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    color: VENI_EMBER,
  },
  knob: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: KNOB_TOP,
    zIndex: 2,
    width: KNOB_W,
    height: KNOB_H,
    borderRadius: KNOB_H / 2,
    backgroundColor: TEAL,
    borderWidth: 1,
    borderColor: TEAL,
    ...Platform.select({
      ios: {
        shadowColor: TEAL,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
});

// ─── Stretch (2-position slider) styles — birebir StoryLengthSlider ──────────
const S_TRACK_HEIGHT = 44;
const S_TRACK_BORDER = 1;
const S_TRACK_PADDING = 4;
const S_SHADOW_X = 3;
const S_SHADOW_Y = 5;
const MINT_TEXT = '#83EEA6';

const sStyles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
  },
  trackOuter: {
    position: 'relative',
    paddingLeft: S_SHADOW_X,
    paddingBottom: S_SHADOW_Y,
  },
  trackShadow: {
    position: 'absolute',
    top: S_SHADOW_Y,
    left: 0,
    right: S_SHADOW_X,
    height: S_TRACK_HEIGHT,
    borderRadius: S_TRACK_HEIGHT / 2,
    backgroundColor: TEAL,
  },
  /** Sadece Kalite (veni) stretch toggle — gölge + track border rengi */
  trackShadowVeniFlame: {
    backgroundColor: VENI_FLAME_SHADOW,
  },
  trackFrontBorderVeniFlame: {
    borderColor: VENI_FLAME_SHADOW,
  },
  trackFront: {
    width: '100%',
    height: S_TRACK_HEIGHT,
    borderRadius: S_TRACK_HEIGHT / 2,
    backgroundColor: TRACK_MINT,
    borderWidth: S_TRACK_BORDER,
    borderColor: TEAL,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sTrackFrontVeni: {
    backgroundColor: 'transparent',
  },
  sTrackFillUnderlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: S_TRACK_HEIGHT / 2,
    overflow: 'hidden',
    zIndex: 0,
  },
  sTrackFillLayer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: S_TRACK_HEIGHT / 2,
    overflow: 'hidden',
  },
  knob: {
    position: 'absolute',
    left: S_TRACK_PADDING,
    top: S_TRACK_PADDING,
    bottom: S_TRACK_PADDING,
    borderRadius: 999,
    backgroundColor: TEAL,
    borderWidth: 1,
    borderColor: TEAL,
    ...Platform.select({
      ios: {
        shadowColor: TEAL,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.35,
        shadowRadius: 5,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  labelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: S_TRACK_PADDING,
  },
  labelHit: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  labelText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    color: TEAL,
    textAlign: 'center',
  },
  labelTextActive: {
    color: MINT_TEXT,
    fontFamily: 'MontserratAlternates_700Bold',
  },
  /** Premium seçili: pasif “Standart” etiketi */
  labelTextOnWarmBg: {
    color: VENI_LABEL_INACTIVE,
  },
  /** Premium: aktif etiket altın (koyu knob üzerinde) */
  labelTextActiveVeni: {
    color: VENI_GOLD_SOFT,
  },
  /** Premium: koyu knob (Öneri 1) */
  knobVeniPremium: {
    backgroundColor: VENI_KNOB_DARK,
    borderColor: VENI_KNOB_DARK,
    ...Platform.select({
      ios: {
        shadowColor: VENI_KNOB_DARK,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
});
// ─────────────────────────────────────────────────────────────────────────────

/** Full-bleed divider: 0.5 stroke + drop shadow (opaque block so iOS actually paints shadow). */
export function LibrarySourceDivider() {
  return (
    <View style={dividerStyles.fullBleed}>
      <View style={dividerStyles.dividerBlock}>
        <View style={dividerStyles.line} />
      </View>
    </View>
  );
}

/** Screen bg — lets iOS/Android draw a real shadow from a non-trivial layer */
const SCREEN_BG = '#FAFBF7';

const dividerStyles = StyleSheet.create({
  fullBleed: {
    width: '100%',
    alignSelf: 'stretch',
    marginTop: 16,
    /** Space below the divider before filters / list */
    marginBottom: 20,
    overflow: 'visible',
  },
  /**
   * Opaque bg + bottom padding gives the compositor a real layer (hairline alone won’t cast a shadow).
   * Match Library screen `safe` background so padding isn’t visible.
   */
  dividerBlock: {
    width: '100%',
    backgroundColor: SCREEN_BG,
    paddingBottom: 0,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(0, 0, 0, 0.25)',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 2,
      },
      android: {
        elevation: 9,
      },
      default: {},
    }),
  },
  line: {
    height: 1,
    width: '100%',
    backgroundColor: TEAL,
    opacity: 0.2,
  },
});
