import {calcSejongGpaPct} from '../../core/utils';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

interface GpaArcGaugeSvgProps {
  label: string;
  value: number;
  max?: number;
  target?: number;
  subText: string;
  tone?: 'accent' | 'success';
}

export function GpaArcGaugeSvg({
  label,
  value,
  max = 4.5,
  target = 3.5,
  subText,
  tone = 'accent',
}: GpaArcGaugeSvgProps) {
  const safeVal = Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
  const pct = max > 0 ? safeVal / max : 0;
  const targetPct = max > 0 ? target / max : 0;

  const w = 180;
  const h = 104;
  const cx = w / 2;
  const cy = 88;
  const r = 68;
  const circum = Math.PI * r;
  const dashOffset = circum * (1 - pct);

  const markerAngle = Math.PI * (1 - targetPct);
  const mx1 = cx + (r - 8) * Math.cos(markerAngle);
  const my1 = cy - (r - 8) * Math.sin(markerAngle);
  const mx2 = cx + (r + 8) * Math.cos(markerAngle);
  const my2 = cy - (r + 8) * Math.sin(markerAngle);

  const strokeColor =
    tone === 'success' || safeVal >= target
      ? 'var(--color-success)'
      : 'var(--color-accent)';
  const pctScore = safeVal > 0 ? `${calcSejongGpaPct(safeVal)}점` : '-';

  return (
    <VStack gap={1} hAlign="center" width="100%">
      <Text type="label" color="secondary" size="sm" weight="bold">
        {label}
      </Text>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        style={{maxWidth: '188px', height: 'auto', display: 'block'}}
        role="img"
        aria-label={`${label}: ${safeVal.toFixed(2)} / ${max.toFixed(2)} (백분율 ${pctScore})`}
      >
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth={12}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={strokeColor}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={circum}
          strokeDashoffset={dashOffset}
          style={{transition: 'stroke-dashoffset 0.35s ease'}}
        />
        {/* 3.50 target marker */}
        <line
          x1={mx1}
          y1={my1}
          x2={mx2}
          y2={my2}
          stroke="#D97706"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <text
          x={cx}
          y={cy - 22}
          textAnchor="middle"
          fill="var(--color-text-primary)"
          fontSize="24"
          fontWeight="900"
        >
          {safeVal.toFixed(2)}
        </text>
        <text
          x={cx}
          y={cy - 3}
          textAnchor="middle"
          fill="var(--color-text-secondary)"
          fontSize="10.5"
          fontWeight="700"
        >
          / {max.toFixed(2)} · 환산 {pctScore}
        </text>
      </svg>
      <Text type="supporting" color="secondary" size="sm" justify="center">
        {subText}
      </Text>
    </VStack>
  );
}
