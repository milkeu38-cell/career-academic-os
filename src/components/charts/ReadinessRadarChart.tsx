import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';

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
  const size = 260;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const radius = 84;
  const rings = [20, 40, 60, 80, 100];
  const n = Math.max(axes.length, 3);

  const pointAt = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const ringPath = (pct: number) =>
    axes
      .map((_, i) => {
        const pt = pointAt(i, pct);
        return `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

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
    <VStack gap={2} hAlign="center" width="100%">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        style={{maxWidth: '280px', height: 'auto', display: 'block'}}
        role="img"
        aria-label={ariaLabel}
      >
        {/* Concentric grid rings */}
        {rings.map((pct) => (
          <path
            key={pct}
            d={ringPath(pct)}
            fill={pct === 100 ? 'var(--color-background-surface)' : 'none'}
            stroke="var(--color-border)"
            strokeWidth={pct === 100 ? 1.5 : 1}
            strokeDasharray={pct === 60 ? '3 3' : undefined}
          />
        ))}

        {/* Radial spokes */}
        {axes.map((a, i) => {
          const outer = pointAt(i, 100);
          return (
            <line
              key={a.label}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--color-border)"
              strokeWidth={1}
            />
          );
        })}

        {/* Value polygon */}
        <path
          d={dataPath}
          fill="var(--color-accent)"
          fillOpacity={0.2}
          stroke="var(--color-accent)"
          strokeWidth={2.4}
          strokeLinejoin="round"
        />

        {/* Vertex dots */}
        {axes.map((a, i) => {
          const pt = pointAt(i, a.value);
          const color =
            a.value >= 70 ? 'var(--color-success)' : 'var(--color-accent)';
          return (
            <circle
              key={`${a.label}-dot`}
              cx={pt.x}
              cy={pt.y}
              r={4.2}
              fill={color}
              stroke="var(--color-background-card)"
              strokeWidth={1.8}
            />
          );
        })}

        {/* Axis labels */}
        {axes.map((a, i) => {
          const lp = pointAt(i, 128);
          const anchor =
            Math.abs(lp.x - cx) < 10
              ? 'middle'
              : lp.x > cx
                ? 'start'
                : 'end';
          return (
            <text
              key={`${a.label}-lbl`}
              x={lp.x}
              y={lp.y}
              textAnchor={anchor}
              dominantBaseline="central"
              fill="var(--color-text-primary)"
              fontSize="11"
              fontWeight="700"
            >
              {a.label}
              <tspan
                x={lp.x}
                dy="13"
                fill={
                  a.value >= 70
                    ? 'var(--color-text-success)'
                    : 'var(--color-text-accent)'
                }
                fontSize="10.5"
                fontWeight="800"
              >
                {a.value}%
              </tspan>
            </text>
          );
        })}

        {/* Center circular backplate preventing radial spoke overlap */}
        <circle
          cx={cx}
          cy={cy + 1}
          r={20}
          fill="var(--color-background-card)"
          stroke="var(--color-border)"
          strokeWidth={1}
        />

        {/* Center average readout */}
        <text
          x={cx}
          y={cy - 5}
          textAnchor="middle"
          fill="var(--color-text-secondary)"
          fontSize="9"
          fontWeight="700"
        >
          종합
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          fill="var(--color-text-primary)"
          fontSize="13"
          fontWeight="900"
        >
          {avg}%
        </text>
      </svg>

      <HStack gap={3} hAlign="center" wrap="wrap">
        <HStack gap={1} vAlign="center">
          <svg width="10" height="10" aria-hidden="true">
            <circle cx="5" cy="5" r="4" fill="var(--color-accent)" />
          </svg>
          <Text type="supporting" color="secondary" size="sm">
            진행 중
          </Text>
        </HStack>
        <HStack gap={1} vAlign="center">
          <svg width="10" height="10" aria-hidden="true">
            <circle cx="5" cy="5" r="4" fill="var(--color-success)" />
          </svg>
          <Text type="supporting" color="secondary" size="sm">
            목표권 (70%+)
          </Text>
        </HStack>
      </HStack>
    </VStack>
  );
}
