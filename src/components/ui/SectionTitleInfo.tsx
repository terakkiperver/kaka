import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Modal,
  type NativeSyntheticEvent,
  type TextLayoutEventData,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

/**
 * Left-aligned section title with an **inline** "i" info button.
 *
 * The "i" is placed right after the last word of the (possibly wrapped)
 * title via `onTextLayout`. Tapping reveals a neo-brutalist dialog box
 * anchored to the button, rendered in a transparent `Modal` so that any
 * tap outside closes it. The dialog auto-flips to the opposite side
 * when the preferred side would overflow the screen.
 *
 * Open: spring (pop). Close: ease-in timing; dialog stays mounted until
 * the close transition finishes.
 */

const TEAL = '#03594D';
const CARD_BG = '#FAFBF7';

/** 26px → 20% smaller */
const INFO_BTN_SIZE = 21;
const INFO_BOX = INFO_BTN_SIZE;
const INFO_GLYPH = Math.round(14 * 0.8);

const DIALOG_MAX_WIDTH = 260;
const SCREEN_MARGIN = 12;
const DIALOG_OPACITY_OPEN = 0.92;
const DIALOG_VERTICAL_OFFSET = 10;

const CLOSE_DURATION_MS = 220;

export type SectionTitleInfoItem = {
  label: string;
  value: string;
};

type Side = 'right' | 'left' | 'auto';

type Props = {
  title: string;
  /** Label/value rows (e.g. `Kısa — ~3 dk`). */
  items?: SectionTitleInfoItem[];
  /** Plain sentence body. Ignored when `items` is set. */
  text?: string;
  /** Fallback: custom content. Ignored when `items` or `text` is set. */
  children?: React.ReactNode;
  side?: Side;
  defaultOpen?: boolean;
  titleStyle?: TextStyle;
  wrapperStyle?: ViewStyle;
  infoAccessibilityLabel?: string;
  /** Optional fixed dialog width as screen ratio (e.g. 0.66 ~= 2/3). */
  dialogMaxWidthRatio?: number;
};

type LastLine = { rightX: number; y: number; height: number };
type AnchorRect = { x: number; y: number; w: number; h: number };

export default function SectionTitleInfo({
  title,
  items,
  text,
  children,
  side = 'auto',
  defaultOpen = false,
  titleStyle,
  wrapperStyle,
  infoAccessibilityLabel,
  dialogMaxWidthRatio,
}: Props) {
  /** Mounted while visible OR during exit animation. */
  const [dialogVisible, setDialogVisible] = useState(defaultOpen);
  const [resolvedSide, setResolvedSide] = useState<'left' | 'right'>(
    side === 'left' ? 'left' : 'right',
  );
  const [lastLine, setLastLine] = useState<LastLine | null>(null);
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);

  const anim = useRef(new Animated.Value(defaultOpen ? 1 : 0)).current;
  const anchorRef = useRef<View>(null);

  const runOpen = useCallback(() => {
    anim.stopAnimation();
    requestAnimationFrame(() => {
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 300,
        friction: 20,
      }).start();
    });
  }, [anim]);

  const runClose = useCallback(() => {
    anim.stopAnimation();
    Animated.timing(anim, {
      toValue: 0,
      duration: CLOSE_DURATION_MS,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setDialogVisible(false);
    });
  }, [anim]);

  const screen = Dimensions.get('window');
  const dialogWidth = dialogMaxWidthRatio
    ? Math.min(
        Math.max(170, Math.floor(screen.width * dialogMaxWidthRatio)),
        screen.width - SCREEN_MARGIN * 2,
      )
    : DIALOG_MAX_WIDTH;

  const handlePress = useCallback(() => {
    if (dialogVisible) {
      runClose();
      return;
    }
    anchorRef.current?.measureInWindow((x, y, w, h) => {
      const screenW = Dimensions.get('window').width;
      const spaceRight = screenW - (x + w) - SCREEN_MARGIN;
      const spaceLeft = x - SCREEN_MARGIN;
      const next: 'left' | 'right' =
        side === 'left'
          ? 'left'
          : side === 'right'
            ? 'right'
            : spaceRight < dialogWidth && spaceLeft > spaceRight
              ? 'left'
              : 'right';
      setResolvedSide(next);
      setAnchorRect({ x, y, w, h });
      setDialogVisible(true);
      runOpen();
    });
  }, [dialogVisible, dialogWidth, runClose, runOpen, side]);

  const handleTextLayout = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) => {
      const lines = e.nativeEvent.lines;
      if (!lines || lines.length === 0) return;
      const last = lines[lines.length - 1];
      const next: LastLine = {
        rightX: last.x + last.width,
        y: last.y,
        height: last.height,
      };
      setLastLine((prev) => {
        if (
          prev &&
          prev.rightX === next.rightX &&
          prev.y === next.y &&
          prev.height === next.height
        )
          return prev;
        return next;
      });
    },
    [],
  );

  const dialogAnim = {
    opacity: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, DIALOG_OPACITY_OPEN],
    }),
    transform: [
      {
        translateX: anim.interpolate({
          inputRange: [0, 1],
          outputRange: resolvedSide === 'left' ? [10, 0] : [-10, 0],
        }),
      },
      { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
      { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
    ],
  };

  const dialogPos = anchorRect
    ? resolvedSide === 'left'
      ? {
          right: Math.max(
            SCREEN_MARGIN,
            screen.width - (anchorRect.x + 4 + 6),
          ),
          bottom: screen.height - anchorRect.y + DIALOG_VERTICAL_OFFSET,
        }
      : {
          left: anchorRect.x + (INFO_BTN_SIZE - 4),
          bottom: screen.height - anchorRect.y + DIALOG_VERTICAL_OFFSET,
        }
    : { left: 0, bottom: 0 };

  return (
    <View style={[styles.wrap, wrapperStyle]}>
      {/** titleBlock reserves right padding so the `i` fits on the last wrapped line */}
      <View style={styles.titleBlock}>
        <Text
          style={[styles.title, titleStyle]}
          onTextLayout={handleTextLayout}
        >
          {title}
        </Text>

        {lastLine && (
          <View
            ref={anchorRef}
            collapsable={false}
            style={[
              styles.infoAnchor,
              {
                left: lastLine.rightX + 8,
                top:
                  lastLine.y +
                  Math.max(0, (lastLine.height - INFO_BOX) / 2),
              },
            ]}
          >
            <Pressable
              onPress={handlePress}
              style={({ pressed }) => [
                styles.infoBtnOuter,
                pressed && styles.infoBtnPressed,
              ]}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={infoAccessibilityLabel ?? 'Info'}
              accessibilityState={{ expanded: dialogVisible }}
            >
              <View
                style={[
                  styles.infoBtnFace,
                  dialogVisible && styles.infoBtnFaceOpen,
                ]}
              >
                <Text
                  style={[styles.infoGlyph, dialogVisible && styles.infoGlyphOpen]}
                >
                  i
                </Text>
              </View>
            </Pressable>
          </View>
        )}
      </View>

      <Modal
        visible={dialogVisible}
        transparent
        animationType="none"
        onRequestClose={runClose}
        hardwareAccelerated
      >
        <Pressable
          style={StyleSheet.absoluteFillObject}
          onPress={runClose}
          accessibilityRole="button"
          accessibilityLabel="Close info"
        />
        {anchorRect && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.dialogShell,
              dialogMaxWidthRatio
                ? { width: dialogWidth }
                : { maxWidth: DIALOG_MAX_WIDTH },
              dialogPos,
              dialogAnim,
            ]}
          >
            <View style={styles.dialogFront}>
              {items && items.length > 0 ? (
                items.map((it) => (
                  <Text
                    key={`${it.label}-${it.value}`}
                    style={styles.rowInline}
                    maxFontSizeMultiplier={1.2}
                  >
                    <Text style={styles.rowInlineLabel}>{it.label}</Text>
                    <Text>{` — ${it.value}`}</Text>
                  </Text>
                ))
              ) : text ? (
                <Text style={styles.bodyText}>{text}</Text>
              ) : (
                children
              )}
            </View>
          </Animated.View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'stretch',
  },
  /** Reserve room on the right for the inline `i` pill so it never gets clipped. */
  titleBlock: {
    position: 'relative',
    width: '100%',
    marginBottom: 12,
    paddingRight: INFO_BOX + 8,
  },
  title: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 20,
    color: TEAL,
    textAlign: 'left',
    lineHeight: 28,
  },

  infoAnchor: {
    position: 'absolute',
    width: INFO_BOX,
    height: INFO_BOX,
  },
  infoBtnOuter: {
    position: 'relative',
    width: INFO_BOX,
    height: INFO_BOX,
  },
  infoBtnPressed: {
    opacity: 0.9,
  },
  infoBtnFace: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: INFO_BTN_SIZE,
    height: INFO_BTN_SIZE,
    borderRadius: INFO_BTN_SIZE / 2,
    backgroundColor: '#FCCDDC',
    borderWidth: 1,
    borderColor: TEAL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnFaceOpen: {
    backgroundColor: TEAL,
  },
  infoGlyph: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: INFO_GLYPH,
    lineHeight: INFO_GLYPH + 2,
    color: TEAL,
    marginTop: -1,
  },
  infoGlyphOpen: {
    color: '#83EEA6',
  },

  // Dialog is rendered inside Modal; positioned via `dialogPos` (window coords).
  dialogShell: {
    position: 'absolute',
    minWidth: 170,
  },
  dialogFront: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
  },
  rowInline: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    lineHeight: 20,
    color: TEAL,
    paddingVertical: 2,
  },
  rowInlineLabel: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    color: TEAL,
  },
  bodyText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: TEAL,
  },
});
