import React from 'react';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { voiceCloneTheme as T } from './voiceCloneTheme';

export function BunnyIcon({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <Ellipse cx={30} cy={16} rx={8} ry={20} fill={T.primary} />
      <Ellipse cx={50} cy={16} rx={8} ry={20} fill={T.primary} />
      <Ellipse cx={40} cy={48} rx={24} ry={20} fill={T.primary} />
      <Circle cx={34} cy={45} r={3} fill={T.white} />
      <Circle cx={46} cy={45} r={3} fill={T.white} />
      <Ellipse cx={40} cy={52} rx={4} ry={2.5} fill={T.white} />
    </Svg>
  );
}

export function MicIconCircle({ size = 32, color = T.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={9} y={2} width={6} height={12} rx={3} />
      <Path d="M5 10a7 7 0 0014 0" />
      <Line x1={12} y1={17} x2={12} y2={22} />
      <Line x1={8} y1={22} x2={16} y2={22} />
    </Svg>
  );
}

export function CheckIcon({ size = 32, color = T.primaryLight }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="20 6 9 17 4 12" />
    </Svg>
  );
}

export function PlayIconSolid({ size = 18, color = T.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon points="5 3 19 12 5 21 5 3" fill={color} />
    </Svg>
  );
}

export function StopIconSolid({ size = 28, color = T.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={4} y={4} width={16} height={16} rx={2} fill={color} />
    </Svg>
  );
}
