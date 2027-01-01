import {useId} from 'react';
import {calcSejongGpaPct} from '../../core/utils';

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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `os-gpa-grad-${uid}`;
  const safeVal = Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
  const pct = max > 0 ? safeVal / max : 0;
  const targetPct = max > 0 ? target / max : 0;

  const w = 180;
  const h = 94;
  const cx = w / 2;
  const cy = 82;
  const r = 64;
  const circum = Math.PI * r;
  const dashOffset = circum * (1 - pct);

  const markerAngle = Math.PI * (1 - targetPct);
  const mx1 = cx + (r - 6) * Math.cos(markerAngle);
  const my1 = cy - (r - 6) * Math.sin(markerAngle);
  const mx2 = cx + (r + 6) * Math.cos(markerAngle);
  const my2 = cy - (r + 6) * Math.sin(markerAngle);

  const isTargetMet = tone === 'success' || safeVal >= target;
  const valueInkColor = isTargetMet ? 'var(--os-success-text)' : 'var(--os-accent-text)';
  const pctScore = safeVal > 0 ? `${calcSejongGpaPct(safeVal)}점` : '-';

  return (
    <div className="os-gpa-gauge">
      <span className="os-gpa-gauge-label">{label}</span>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        className="os-gpa-gauge-svg"
        role="img"
        aria-label={`${label}: ${safeVal.toFixed(2)} / ${max.toFixed(2)} (백분율 ${pctScore})`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop
              offset="0%"
              stopColor={isTargetMet ? 'var(--os-info)' : 'var(--os-accent)'}
            />
            <stop
              offset="100%"
              stopColor={isTargetMet ? 'var(--os-success)' : 'var(--os-info)'}
            />
          </linearGradient>
        </defs>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="var(--os-bg-active)"
          strokeWidth={7.5}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeDasharray={circum}
          strokeDashoffset={dashOffset}
          style={{transition: 'stroke-dashoffset 240ms var(--os-ease-snap)'}}
        />
        {/* 3.50 target tick */}
        <line
          x1={mx1}
          y1={my1}
          x2={mx2}
          y2={my2}
          stroke="var(--os-warning)"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <text
          x={cx}
          y={cy - 22}
          textAnchor="middle"
          fill={valueInkColor}
          fontSize="23"
          fontWeight="700"
          style={{fontVariantNumeric: 'tabular-nums'}}
        >
          {safeVal.toFixed(2)}
        </text>
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          fill="var(--os-ink-muted)"
          fontSize="11.5"
          fontWeight="500"
          style={{fontVariantNumeric: 'tabular-nums'}}
        >
          / {max.toFixed(2)} · {pctScore}
        </text>
      </svg>
      <span className="os-gpa-gauge-sub">{subText}</span>
    </div>
  );
}
