import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

const BLINK_MS = 170;

const OPEN_PATH =
  'M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1177 16.1177 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z';

const BLINK_PATH =
  'M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1177 16.1177 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM92.7998 96C92.7998 96.8405 92.9655 97.6727 93.2871 98.4492C93.6087 99.2257 94.0805 99.9311 94.6748 100.525C95.2691 101.12 95.9746 101.591 96.751 101.913C97.5274 102.235 98.3599 102.4 99.2002 102.4C100.041 102.4 100.873 102.235 101.649 101.913C102.426 101.591 103.131 101.12 103.726 100.525C104.32 99.9312 104.791 99.2256 105.112 98.4492C105.434 97.6727 105.6 96.8405 105.6 96H92.7998Z';

function OpenFace({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 160 136" fill="none">
      <Path d={OPEN_PATH} fill="#03594D" />
      <Rect x={34} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={54} cy={24} rx={20} ry={24} fill="#03594D" />
      <Rect x={86} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={106} cy={24} rx={20} ry={24} fill="#03594D" />
    </Svg>
  );
}

function BlinkFace({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 160 136" fill="none">
      <Rect x={34} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={54} cy={24} rx={20} ry={24} fill="#03594D" />
      <Rect x={86} y={24} width={40} height={40} fill="#03594D" />
      <Ellipse cx={106} cy={24} rx={20} ry={24} fill="#03594D" />
      <Path d={BLINK_PATH} fill="#03594D" />
    </Svg>
  );
}

export type VeniMascotIconProps = {
  width?: number;
  height?: number;
  /** Periodic blinks while mounted (e.g. processing / waiting states) */
  autoBlink?: boolean;
  autoBlinkIntervalMs?: number;
};

/** HomeScreen mascot — scalable + optional idle blink loop */
export default function VeniMascotIcon({
  width = 88,
  height = Math.round((88 * 170) / 200),
  autoBlink = false,
  autoBlinkIntervalMs = 2400,
}: VeniMascotIconProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [autoTick, setAutoTick] = useState(0);
  const blinkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerBlink = useCallback(() => {
    if (blinkTimeoutRef.current) {
      clearTimeout(blinkTimeoutRef.current);
    }
    setIsBlinking(true);
    blinkTimeoutRef.current = setTimeout(() => {
      setIsBlinking(false);
      blinkTimeoutRef.current = null;
    }, BLINK_MS);
  }, []);

  useEffect(
    () => () => {
      if (blinkTimeoutRef.current) {
        clearTimeout(blinkTimeoutRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (autoTick === 0) return;
    triggerBlink();
  }, [autoTick, triggerBlink]);

  useEffect(() => {
    if (!autoBlink) return;
    const id = setInterval(() => setAutoTick((t) => t + 1), autoBlinkIntervalMs);
    return () => clearInterval(id);
  }, [autoBlink, autoBlinkIntervalMs]);

  useEffect(() => {
    if (!autoBlink) return;
    const id = setTimeout(() => setAutoTick((t) => t + 1), 500);
    return () => clearTimeout(id);
  }, [autoBlink]);

  return (
    <View style={{ width, height }} accessibilityRole="image" accessibilityLabel="Veni">
      {isBlinking ? <BlinkFace width={width} height={height} /> : <OpenFace width={width} height={height} />}
    </View>
  );
}
