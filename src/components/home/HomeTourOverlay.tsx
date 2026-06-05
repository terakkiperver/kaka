import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  LayoutChangeEvent,
} from 'react-native';
import Svg, { Defs, Mask, Rect, Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import {
  useHomeTourStore,
  HOME_TOUR_STEPS,
  TourRect,
  TourTargetKey,
} from '../../store/homeTourStore';

const TEAL = '#03594D';
const RING = '#83EEA6';
const OVERLAY_FILL = 'rgba(3,89,77,0.78)';
const CARD_BG = '#FFFDF4';

const CUTOUT_PAD = 12;
const ARROW_GAP = 16;
const TOOLTIP_GAP = 14;
const SCREEN_MARGIN = 16;

const CAVEAT_BODY = 'Caveat_600SemiBold';
const CAVEAT_TITLE = 'Caveat_700Bold';

type ArrowPath = { curve: string; head: string };

/** Circle spotlight geometry per target — token chip is horizontal, needs tighter fit. */
function resolveSpotlight(stepKey: TourTargetKey, rect: TourRect) {
  if (stepKey === 'token') {
    const cx = rect.x + rect.width * 0.42;
    const cy = rect.y + rect.height * 0.54;
    // Between full-width circle (too large) and min-height circle (too small) — ~nav button size.
    const r = (Math.min(rect.width, rect.height) + Math.max(rect.width, rect.height)) / 4 + 10;
    return { cx, cy, r };
  }
  return {
    cx: rect.x + rect.width / 2,
    cy: rect.y + rect.height / 2,
    r: Math.max(rect.width, rect.height) / 2 + CUTOUT_PAD,
  };
}

function buildArrow(
  from: { x: number; y: number },
  to: { x: number; y: number },
): ArrowPath {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  // perpendicular offset gives the line a loose, hand-drawn bow
  const nx = -dy / len;
  const ny = dx / len;
  const bow = Math.min(36, len * 0.28);
  const cx = midX + nx * bow;
  const cy = midY + ny * bow;
  const curve = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;

  const angle = Math.atan2(to.y - cy, to.x - cx);
  const headLen = 15;
  const spread = 0.5;
  const h1x = to.x - headLen * Math.cos(angle - spread);
  const h1y = to.y - headLen * Math.sin(angle - spread);
  const h2x = to.x - headLen * Math.cos(angle + spread);
  const h2y = to.y - headLen * Math.sin(angle + spread);
  const head = `M ${h1x} ${h1y} L ${to.x} ${to.y} L ${h2x} ${h2y}`;
  return { curve, head };
}

export default function HomeTourOverlay() {
  const { t } = useTranslation();
  const { width: screenW, height: screenH } = useWindowDimensions();

  const status = useHomeTourStore((s) => s.status);
  const stepIndex = useHomeTourStore((s) => s.stepIndex);
  const targets = useHomeTourStore((s) => s.targets);
  const next = useHomeTourStore((s) => s.next);
  const skip = useHomeTourStore((s) => s.skip);

  const [tooltipH, setTooltipH] = useState(0);

  const onTooltipLayout = useCallback((e: LayoutChangeEvent) => {
    setTooltipH(e.nativeEvent.layout.height);
  }, []);

  const stepKey = HOME_TOUR_STEPS[stepIndex];
  const rect: TourRect | null = stepKey ? targets[stepKey] : null;
  const isLast = stepIndex >= HOME_TOUR_STEPS.length - 1;

  const geom = useMemo(() => {
    if (!rect || !stepKey) return null;
    const { cx, cy, r } = resolveSpotlight(stepKey, rect);
    const tooltipBelow = cy < screenH / 2;

    const tooltipW = Math.min(300, screenW - SCREEN_MARGIN * 2);
    const left = Math.max(
      SCREEN_MARGIN,
      Math.min(cx - tooltipW / 2, screenW - SCREEN_MARGIN - tooltipW),
    );

    let top: number;
    if (tooltipBelow) {
      top = cy + r + ARROW_GAP + TOOLTIP_GAP;
    } else {
      top = cy - r - ARROW_GAP - TOOLTIP_GAP - (tooltipH || 120);
    }
    top = Math.max(SCREEN_MARGIN, Math.min(top, screenH - SCREEN_MARGIN - (tooltipH || 120)));

    const arrowFromX = Math.max(left + 24, Math.min(cx, left + tooltipW - 24));
    let arrow: ArrowPath | null = null;
    if (tooltipH > 0) {
      if (tooltipBelow) {
        arrow = buildArrow(
          { x: arrowFromX, y: top - ARROW_GAP * 0.4 },
          { x: cx, y: cy + r + 4 },
        );
      } else {
        arrow = buildArrow(
          { x: arrowFromX, y: top + tooltipH + ARROW_GAP * 0.4 },
          { x: cx, y: cy - r - 4 },
        );
      }
    }

    return { cx, cy, r, tooltipW, left, top, arrow };
  }, [rect, stepKey, screenW, screenH, tooltipH]);

  if (status !== 'active') return null;

  const title = t(`homeTour.steps.${stepKey}.title`);
  const body = t(`homeTour.steps.${stepKey}.body`);
  const stepLabel = `${stepIndex + 1}/${HOME_TOUR_STEPS.length}`;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={skip}>
      {/* Tap anywhere advances to the next step */}
      <Pressable style={styles.fill} onPress={next} accessibilityRole="button">
        <Svg width={screenW} height={screenH} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <Mask id="spotlight">
              <Rect x={0} y={0} width={screenW} height={screenH} fill="white" />
              {geom ? <Circle cx={geom.cx} cy={geom.cy} r={geom.r} fill="black" /> : null}
            </Mask>
          </Defs>
          <Rect
            x={0}
            y={0}
            width={screenW}
            height={screenH}
            fill={OVERLAY_FILL}
            mask="url(#spotlight)"
          />
          {geom ? (
            <Circle
              cx={geom.cx}
              cy={geom.cy}
              r={geom.r}
              stroke={RING}
              strokeWidth={3}
              fill="none"
            />
          ) : null}
          {geom?.arrow ? (
            <>
              <Path
                d={geom.arrow.curve}
                stroke={CARD_BG}
                strokeWidth={4}
                fill="none"
                strokeLinecap="round"
              />
              <Path
                d={geom.arrow.head}
                stroke={CARD_BG}
                strokeWidth={4}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : null}
        </Svg>

        {/* Skip — top-right corner */}
        <Pressable
          style={[styles.skip, { top: SCREEN_MARGIN + 24 }]}
          onPress={skip}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('homeTour.skip')}
        >
          <Text style={styles.skipText}>{t('homeTour.skip')}</Text>
        </Pressable>

        {/* Tooltip card */}
        <View
          onLayout={onTooltipLayout}
          style={[
            styles.cardOuter,
            geom
              ? { width: geom.tooltipW, left: geom.left, top: geom.top }
              : { width: Math.min(300, screenW - 32), alignSelf: 'center', top: screenH / 2 - 80 },
          ]}
        >
          <View style={styles.cardShadow} />
          <View style={styles.cardFront}>
            <Text style={styles.stepLabel}>{stepLabel}</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
            <Pressable
              style={styles.nextBtn}
              onPress={next}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isLast ? t('homeTour.done') : t('homeTour.next')}
            >
              <Text style={styles.nextText}>
                {isLast ? t('homeTour.done') : t('homeTour.next')}
              </Text>
              {!isLast ? (
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M5 12h13M13 6l6 6-6 6"
                    stroke={TEAL}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              ) : null}
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  skip: {
    position: 'absolute',
    right: SCREEN_MARGIN,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: CARD_BG,
    backgroundColor: 'rgba(3,89,77,0.35)',
  },
  skipText: {
    fontFamily: CAVEAT_BODY,
    fontSize: 20,
    color: CARD_BG,
  },
  cardOuter: {
    position: 'absolute',
  },
  cardShadow: {
    position: 'absolute',
    top: 5,
    left: 4,
    right: -4,
    bottom: -5,
    backgroundColor: TEAL,
    borderRadius: 20,
  },
  cardFront: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: TEAL,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
  },
  stepLabel: {
    fontFamily: CAVEAT_BODY,
    fontSize: 18,
    color: '#3F8F80',
    marginBottom: 2,
  },
  title: {
    fontFamily: CAVEAT_TITLE,
    fontSize: 28,
    lineHeight: 30,
    color: TEAL,
    marginBottom: 2,
  },
  body: {
    fontFamily: CAVEAT_BODY,
    fontSize: 22,
    lineHeight: 26,
    color: '#1F4A43',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: TEAL,
    backgroundColor: RING,
  },
  nextText: {
    fontFamily: CAVEAT_TITLE,
    fontSize: 22,
    color: TEAL,
  },
});
