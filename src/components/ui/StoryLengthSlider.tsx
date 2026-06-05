import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Platform,
  PanResponder,
  type LayoutChangeEvent,
  type GestureResponderEvent,
} from 'react-native';

/**
 * Neo-brutalist 3-position slider for story length.
 *
 * Tasarım dili `AnimatedPillButton` ve `LibrarySourceToggle` ile aynı:
 * mint (#82E9AA) track + `#03594D` teal knob + hard-offset drop shadow.
 * Seçili pozisyon, seçili pill gibi teal zemin + mint (#83EEA6) metin.
 *
 * Kullanım:
 *   <StoryLengthSlider value={length} onChange={setLength} labels={{short, medium, long}} />
 */

export type StoryLengthKey = 'short' | 'medium' | 'long';

const ORDER: StoryLengthKey[] = ['short', 'medium', 'long'];

const TRACK_HEIGHT = 44;
const TRACK_BORDER = 1;
const TRACK_PADDING = 4;
const TRACK_MINT = '#82E9AA';
const TEAL = '#03594D';
const MINT_TEXT = '#83EEA6';
const SHADOW_OFFSET_X = 3;
const SHADOW_OFFSET_Y = 5;

type Props = {
  value: StoryLengthKey;
  onChange: (next: StoryLengthKey) => void;
  labels: Record<StoryLengthKey, string>;
};

export default function StoryLengthSlider({ value, onChange, labels }: Props) {
  const [trackW, setTrackW] = useState(0);
  const currentIndex = Math.max(0, ORDER.indexOf(value));

  const slide = useRef(new Animated.Value(currentIndex)).current;

  useEffect(() => {
    Animated.spring(slide, {
      toValue: currentIndex,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [currentIndex, slide]);

  const innerW = Math.max(0, trackW - 2 * TRACK_BORDER);
  const segmentW = innerW > 0 ? innerW / 3 : 0;
  const knobW = Math.max(0, segmentW - 2 * TRACK_PADDING);

  const knobTx = slide.interpolate({
    inputRange: [0, 2],
    outputRange: [0, segmentW * 2],
  });

  const onTrackLayout = (e: LayoutChangeEvent) => {
    setTrackW(e.nativeEvent.layout.width);
  };

  /** Refs so PanResponder closures always see the latest values. */
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const segmentWRef = useRef(segmentW);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    segmentWRef.current = segmentW;
  }, [segmentW]);

  const applyFromLocationX = (locationX: number) => {
    const seg = segmentWRef.current;
    if (seg <= 0) return;
    const clamped = Math.max(0, Math.min(seg * 3 - 1, locationX));
    const idx = Math.max(0, Math.min(2, Math.floor(clamped / seg)));
    const next = ORDER[idx];
    if (next !== valueRef.current) onChangeRef.current(next);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        applyFromLocationX(e.nativeEvent.locationX);
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        applyFromLocationX(e.nativeEvent.locationX);
      },
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      <View style={styles.trackOuter}>
        <View style={styles.trackShadow} />
        <View
          style={styles.trackFront}
          onLayout={onTrackLayout}
          {...panResponder.panHandlers}
        >
          {knobW > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.knob,
                {
                  width: knobW,
                  transform: [{ translateX: knobTx }],
                },
              ]}
            />
          )}
          <View style={styles.labelsRow} pointerEvents="box-none">
            {ORDER.map((k, i) => {
              const active = currentIndex === i;
              return (
                <Pressable
                  key={k}
                  style={styles.labelHit}
                  onPress={() => {
                    if (valueRef.current !== k) onChangeRef.current(k);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={labels[k]}
                >
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    style={[
                      styles.labelText,
                      active && styles.labelTextActive,
                    ]}
                  >
                    {labels[k]}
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

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
  },
  /** Outer hosts the offset shadow (bottom-left) like `LibrarySourceToggle`. */
  trackOuter: {
    position: 'relative',
    paddingLeft: SHADOW_OFFSET_X,
    paddingBottom: SHADOW_OFFSET_Y,
  },
  trackShadow: {
    position: 'absolute',
    top: SHADOW_OFFSET_Y,
    left: 0,
    right: SHADOW_OFFSET_X,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: TEAL,
  },
  trackFront: {
    width: '100%',
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: TRACK_MINT,
    borderWidth: TRACK_BORDER,
    borderColor: TEAL,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  knob: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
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
    paddingHorizontal: TRACK_PADDING,
  },
  labelHit: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  labelText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    color: TEAL,
    textAlign: 'center',
    width: '100%',
  },
  labelTextActive: {
    color: MINT_TEXT,
    fontFamily: 'MontserratAlternates_700Bold',
  },
});
