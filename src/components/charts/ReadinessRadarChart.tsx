import {useId} from 'react';

export interface RadarAxis {
  label: string;
  value: number; // 0 ~ 100
}

interface ReadinessRadarChartProps {
  axes: RadarAxis[];
  title?: string;
}

export function ReadinessRadarChart({
  axes,
  title = '5축 취업 준비도 레이더',
}: ReadinessRadarChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const fillGradId = `os-radar-poly-${uid}`;
  const size = 256;
  const cx = size / 2;
  const cy = size / 2 + 2;
  const radius = 82;
  const rings = [25, 50, 75, 100];
  const n = Math.max(axes.length, 3);

  const pointAt = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPath =
    axes
      .map((a, i) => {
        const pt = pointAt(i, a.value);
        return `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  const avg = Math.round(
    axes.reduce((sum, a) => sum + Math.max(0, Math.min(100, a.value)), 0) / n,
  );
  const ariaLabel = `${title}: 평균 ${avg}%, ${axes.map((a) => `${a.label} ${a.value}%`).join(', ')}`;

  return (
    <div className="os-radar-wrap">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        className="os-radar-svg"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <radialGradient id={fillGradId} cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="var(--os-info)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--os-accent)" stopOpacity="0.30" />
          </radialGradient>
        </defs>

        {/* Fine concentric circular grid */}
        {rings.map((pct) => (
          <circle
            key={pct}
            cx={cx}
            cy={cy}
            r={(pct / 100) * radius}
            fill="none"
            stroke="var(--os-radar-grid)"
            strokeWidth={1}
            strokeDasharray={pct === 50 ? '2 3' : undefined}
          />
        ))}

        {/* Precision radial spokes */}
        {axes.map((a, i) => {
          const outer = pointAt(i, 100);
          return (
            <line
              key={a.label}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--os-radar-grid)"
              strokeWidth={1}
            />
          );
        })}

        {/* Cobalt translucent polygon + 1.5px precision outline */}
        <path
          d={dataPath}
          fill={`url(#${fillGradId})`}
          stroke="var(--os-accent)"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />

        {/* Vertex glow halos + crisp nodes */}
        {axes.map((a, i) => {
          const pt = pointAt(i, a.value);
          const strokeColor = a.value >= 70 ? 'var(--os-success)' : 'var(--os-info)';
          return (
            <g key={`${a.label}-dot`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={7}
                fill={strokeColor}
                fillOpacity={0.18}
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={3.4}
                fill="var(--os-bg-elevated)"
                stroke={strokeColor}
                strokeWidth={1.8}
              />
            </g>
          );
        })}

        {/* Axis labels & tabular percentages */}
        {axes.map((a, i) => {
          const lp = pointAt(i, 128);
          const anchor =
            Math.abs(lp.x - cx) < 10 ? 'middle' : lp.x > cx ? 'start' : 'end';
          return (
            <text
              key={`${a.label}-lbl`}
              x={lp.x}
              y={lp.y - 4}
              textAnchor={anchor}
              dominantBaseline="central"
              fill="var(--os-ink-body)"
              fontSize="11.5"
              fontWeight="500"
            >
              {a.label}
              <tspan
                x={lp.x}
                dy="14"
                fill={a.value >= 70 ? 'var(--os-success-text)' : 'var(--os-accent-text)'}
                fontSize="11.5"
                fontWeight="700"
                style={{fontVariantNumeric: 'tabular-nums'}}
              >
                {a.value}%
              </tspan>
            </text>
          );
        })}

        {/* Center backplate & aggregate readout */}
        <circle
          cx={cx}
          cy={cy}
          r={20}
          fill="var(--os-bg-surface)"
          stroke="var(--os-accent-border)"
          strokeWidth={1.2}
        />
        <text
          x={cx}
          y={cy - 5}
          textAnchor="middle"
          fill="var(--os-ink-muted)"
          fontSize="9.5"
          fontWeight="600"
        >
          종합
        </text>
        <text
          x={cx}
          y={cy + 9}
          textAnchor="middle"
          fill="var(--os-accent-text)"
          fontSize="13"
          fontWeight="700"
          style={{fontVariantNumeric: 'tabular-nums'}}
        >
          {avg}%
        </text>
      </svg>
    </div>
  );
}
