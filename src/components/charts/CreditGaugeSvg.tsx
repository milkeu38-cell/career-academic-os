import {Badge} from '@astryxdesign/core/Badge';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

interface CreditGaugeSvgProps {
  title: string;
  current: number;
  planned: number;
  target: number;
  unit: string;
  subNote?: string;
}

export function CreditGaugeSvg({
  title,
  current,
  planned,
  target,
  unit,
  subNote,
}: CreditGaugeSvgProps) {
  const safeTarget = Math.max(target, 1);
  const earnedPct = Math.min(100, Math.round((current / safeTarget) * 100));
  const planPct = Math.min(100, Math.round((planned / safeTarget) * 100));
  const isDone = current >= target;
  const hasPlanAhead = planned > current;

  const trackW = 240;
  const trackH = 10;
  const earnedW = (earnedPct / 100) * trackW;
  const planW = (planPct / 100) * trackW;

  return (
    <VStack gap={2} width="100%">
      <HStack hAlign="between" vAlign="center" gap={2}>
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <Text type="label" weight="bold" size="base">
            {title}
          </Text>
          {isDone ? (
            <Badge label="충족" variant="success" />
          ) : hasPlanAhead ? (
            <Badge label={`예정 ${planned}/${target}`} variant="info" />
          ) : null}
        </HStack>
        <Text
          type="label"
          weight="bold"
          size="lg"
          color={isDone ? 'primary' : 'accent'}
          hasTabularNumbers
        >
          {earnedPct}%
        </Text>
      </HStack>

      <svg
        viewBox={`0 0 ${trackW} ${trackH}`}
        width="100%"
        height={trackH}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${title}: 이수 ${current}${unit}, 예정 포함 ${planned}${unit} / 목표 ${target}${unit}`}
        style={{display: 'block', borderRadius: '999px'}}
      >
        <rect
          x={0}
          y={0}
          width={trackW}
          height={trackH}
          rx={trackH / 2}
          fill="var(--color-border)"
        />
        {planW > 0 && (
          <rect
            x={0}
            y={0}
            width={planW}
            height={trackH}
            rx={trackH / 2}
            fill="var(--color-accent)"
            fillOpacity={0.42}
          />
        )}
        {earnedW > 0 && (
          <rect
            x={0}
            y={0}
            width={earnedW}
            height={trackH}
            rx={trackH / 2}
            fill={isDone ? 'var(--color-success)' : 'var(--color-accent)'}
          />
        )}
      </svg>

      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
        <Text type="supporting" color="secondary" size="sm">
          {subNote || (isDone ? '목표 충족 완료' : `잔여 ${Math.max(0, target - current)}${unit}`)}
        </Text>
        <Text type="label" weight="bold" size="sm" hasTabularNumbers>
          {current}/{target}
          {unit}
        </Text>
      </HStack>
    </VStack>
  );
}
