import React, { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

const TEAL = '#03594D';
/** Pause (off): light FAFBF7 glass. Play / autoplay on: neutral light teal glass. */
const TRACK_OFF = 'rgba(250, 251, 247, 0.52)';
const TRACK_ON = 'rgba(3, 89, 77, 0.14)';
const TRACK_BORDER = 'rgba(3, 89, 77, 0.32)';
const THUMB_BG = 'rgba(255, 255, 255, 0.68)';
const THUMB_BORDER = 'rgba(3, 89, 77, 0.28)';
const INFO_BG = 'rgba(250, 251, 247, 0.52)';
const INFO_BG_OPEN = 'rgba(3, 89, 77, 0.42)';
const DIALOG_BG = 'rgba(250, 251, 247, 0.78)';

const TRACK_H = 30;
const TRACK_W = 52;
const THUMB = 24;
const PAD = 3;
const TRAVEL = TRACK_W - PAD * 2 - THUMB;

const INFO_SIZE = 16;
const INFO_GLYPH = 9;
const DIALOG_MAX_WIDTH = 260;
const SCREEN_MARGIN = 12;
const CLOSE_MS = 220;

function TogglePlayIcon() {
  return (
    <Svg width={9} height={11} viewBox="0 0 11 13" fill="none">
      <Path
        d="M0 1.0014V11.3614C0 12.1514 0.87 12.6314 1.54 12.2014L9.68 7.0214C10.3 6.6314 10.3 5.7314 9.68 5.3314L1.54 0.161405C0.87 -0.268596 0 0.211405 0 1.0014Z"
        fill={TEAL}
      />
    </Svg>
  );
}

function TogglePauseIcon() {
  return (
    <Svg width={7} height={9} viewBox="0 0 12 14" fill="none">
      <Path
        d="M2 14C3.1 14 4 13.1 4 12V2C4 0.9 3.1 0 2 0C0.9 0 0 0.9 0 2V12C0 13.1 0.9 14 2 14ZM8 2V12C8 13.1 8.9 14 10 14C11.1 14 12 13.1 12 12V2C12 0.9 11.1 0 10 0C8.9 0 8 0.9 8 2Z"
        fill={TEAL}
      />
    </Svg>
  );
}

type Props = {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  toggleA11y: string;
  infoText: string;
  infoA11y: string;
};

export default function StoryAutoplayToggle({
  enabled,
  onChange,
  toggleA11y,
  infoText,
  infoA11y,
}: Props) {
  const slide = useRef(new Animated.Value(enabled ? 1 : 0)).current;
  const [infoOpen, setInfoOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const infoAnim = useRef(new Animated.Value(0)).current;
  const infoRef = useRef<View>(null);

  React.useEffect(() => {
    Animated.spring(slide, {
      toValue: enabled ? 1 : 0,
      useNativeDriver: false,
      speed: 24,
      bounciness: 6,
    }).start();
  }, [enabled, slide]);

  const trackBg = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [TRACK_OFF, TRACK_ON],
  });

  const toggle = () => onChange(!enabled);

  const openInfo = useCallback(() => {
    infoRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ x, y, w, h });
      setInfoOpen(true);
      infoAnim.setValue(0);
      Animated.spring(infoAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 300,
        friction: 20,
      }).start();
    });
  }, [infoAnim]);

  const closeInfo = useCallback(() => {
    Animated.timing(infoAnim, {
      toValue: 0,
      duration: CLOSE_MS,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setInfoOpen(false);
    });
  }, [infoAnim]);

  const screen = Dimensions.get('window');
  const dialogLeft = anchor
    ? Math.min(
        Math.max(SCREEN_MARGIN, anchor.x + INFO_SIZE - 8),
        screen.width - DIALOG_MAX_WIDTH - SCREEN_MARGIN,
      )
    : SCREEN_MARGIN;
  const dialogBottom = anchor ? screen.height - anchor.y + 10 : 0;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={toggle}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled }}
        accessibilityLabel={toggleA11y}
        style={({ pressed }) => [styles.trackOuter, pressed && styles.pressed]}
        hitSlop={6}
      >
        <Animated.View style={[styles.track, { backgroundColor: trackBg }]}>
          <Animated.View
            style={[
              styles.thumb,
              {
                transform: [
                  {
                    translateX: slide.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, TRAVEL],
                    }),
                  },
                ],
              },
            ]}
          >
            {enabled ? <TogglePlayIcon /> : <TogglePauseIcon />}
          </Animated.View>
        </Animated.View>
      </Pressable>

      <View ref={infoRef} collapsable={false}>
        <Pressable
          onPress={infoOpen ? closeInfo : openInfo}
          style={({ pressed }) => [styles.infoOuter, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={infoA11y}
          accessibilityState={{ expanded: infoOpen }}
        >
          <View style={[styles.infoFace, infoOpen && styles.infoFaceOpen]}>
            <Text style={[styles.infoGlyph, infoOpen && styles.infoGlyphOpen]}>i</Text>
          </View>
        </Pressable>
      </View>

      <Modal visible={infoOpen} transparent animationType="none" onRequestClose={closeInfo}>
        <Pressable style={StyleSheet.absoluteFillObject} onPress={closeInfo} accessibilityLabel="Close" />
        {anchor && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.dialog,
              { left: dialogLeft, bottom: dialogBottom, maxWidth: DIALOG_MAX_WIDTH },
              {
                opacity: infoAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.92] }),
                transform: [
                  { translateY: infoAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
                  { scale: infoAnim.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
                ],
              },
            ]}
          >
            <Text style={styles.dialogText}>{infoText}</Text>
          </Animated.View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pressed: {
    opacity: 0.88,
  },
  trackOuter: {
    paddingBottom: 2,
  },
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    borderWidth: 1,
    borderColor: TRACK_BORDER,
    justifyContent: 'center',
    paddingHorizontal: PAD,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: THUMB_BG,
    borderWidth: 1,
    borderColor: THUMB_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: TEAL,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  infoOuter: {
    width: INFO_SIZE,
    height: INFO_SIZE,
  },
  infoFace: {
    width: INFO_SIZE,
    height: INFO_SIZE,
    borderRadius: INFO_SIZE / 2,
    backgroundColor: INFO_BG,
    borderWidth: 1,
    borderColor: TRACK_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoFaceOpen: {
    backgroundColor: INFO_BG_OPEN,
    borderColor: 'rgba(3, 89, 77, 0.45)',
  },
  infoGlyph: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: INFO_GLYPH,
    lineHeight: INFO_GLYPH + 2,
    color: TEAL,
    marginTop: -1,
  },
  infoGlyphOpen: {
    color: 'rgba(131, 238, 166, 0.95)',
  },
  dialog: {
    position: 'absolute',
    backgroundColor: DIALOG_BG,
    borderWidth: 1,
    borderColor: TRACK_BORDER,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minWidth: 170,
  },
  dialogText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: TEAL,
  },
});
