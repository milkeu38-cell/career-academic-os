import {useMemo} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/HStack';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {safeUrl} from '../../core/utils';
import {useFeedActions, useFeedState, useUiActions} from '../../state/CareerOsContext';
import {getActiveSeasonChecks} from '../../utils/careerHubHelpers';

/**
 * Tab 4 exclusive Monthly & Seasonal Routine Bar.
 * Strictly isolated from Tab 1 D-Day calendar unless the user explicitly clicks [달력 등록].
 */
export function RoutineSeasonBar() {
  const {routineTracker} = useFeedState();
  const {incrementJobdaCount, addDdayEntry} = useFeedActions();
  const {showNotice} = useUiActions();

  const jobda = routineTracker.jobdaMonthlyCount;
  const target = jobda.target || 5;
  const pct = Math.min(100, Math.round((jobda.count / target) * 100));
  const seasonItems = useMemo(() => getActiveSeasonChecks(), []);

  return (
    <div className="os-grid-2 os-no-print">
      {/* JOBDA Monthly AI Aptitude Practice Tracker */}
      <Card padding={4} elevation="low">
        <VStack gap={2}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <HStack gap={1.5} vAlign="center" wrap="wrap">
              <Text type="label" weight="bold" size="sm">
                🧠 JOBDA AI 역검 월간 연습 ({jobda.monthKey})
              </Text>
              <Badge
                label={`${jobda.count} / ${target}회`}
                variant={jobda.count >= target ? 'success' : 'purple'}
              />
            </HStack>
            <HStack gap={1} vAlign="center">
              <Button
                label="-1"
                size="sm"
                variant="ghost"
                isDisabled={jobda.count <= 0}
                onClick={() => incrementJobdaCount(-1)}
              />
              <Button
                label="+1회 완료"
                size="sm"
                variant="primary"
                onClick={() => {
                  incrementJobdaCount(1);
                  showNotice(
                    jobda.count + 1 >= target
                      ? `🎉 ${jobda.monthKey} JOBDA 목표(${target}회)를 달성했습니다!`
                      : `JOBDA AI 역검 ${jobda.count + 1}/${target}회 기록 완료`,
                    'success',
                  );
                }}
              />
            </HStack>
          </HStack>

          <ProgressBar
            label="JOBDA 월간 연습 진행률"
            value={pct}
            max={100}
            variant={jobda.count >= target ? 'success' : 'accent'}
          />

          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <Text type="supporting" color="secondary" size="sm">
              매월 1일 자동 리셋 · Tab 1 일정 미오염
              {jobda.history.length > 0
                ? ` · 직전월(${jobda.history[0].monthKey}): ${jobda.history[0].count}회`
                : ''}
            </Text>
            <Button
              label="JOBDA 무료연습 ↗"
              size="sm"
              variant="ghost"
              href={safeUrl('https://www.jobda.im/')}
              target="_blank"
              rel="noopener noreferrer"
            />
          </HStack>
        </VStack>
      </Card>

      {/* Active Season Alerts Compact Card */}
      <Card padding={4} elevation="low">
        <VStack gap={2}>
          <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap">
            <Text type="label" weight="bold" size="sm">
              🗓️ 이번 달 핵심 취업 시즌 체크
            </Text>
            <Badge
              label={`도래 ${seasonItems.filter((s) => s.isActiveNow).length}건`}
              variant={seasonItems.some((s) => s.isActiveNow) ? 'warning' : 'neutral'}
            />
          </HStack>
          <div className="os-season-grid">
            {seasonItems.map((item) => {
              const href = safeUrl(item.url);
              return (
                <div
                  key={item.id}
                  className={`os-season-pill${item.isActiveNow ? ' is-active' : ''}`}
                  title={item.note}
                >
                  <VStack gap={0.5} style={{minWidth: 0, flex: 1}}>
                    <HStack gap={1} vAlign="center" wrap="wrap">
                      <Text type="body" weight="bold" size="sm">
                        {item.isActiveNow ? '🔥 ' : ''}
                        {item.label}
                      </Text>
                      <Badge
                        label={item.isActiveNow ? '시즌 OPEN' : item.windowText}
                        variant={item.isActiveNow ? 'warning' : 'neutral'}
                      />
                    </HStack>
                    <Text type="supporting" color="secondary" size="sm">
                      {item.note}
                    </Text>
                  </VStack>
                  <HStack gap={1} vAlign="center" style={{flexShrink: 0}}>
                    {item.ddayDate && item.ddayTitle && (
                      <Button
                        label="📅 등록"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const res = addDdayEntry(item.ddayTitle!, item.ddayDate!, {
                            url: href,
                            internalTab: 'activity',
                            source: '시즌 체크',
                          });
                          showNotice(
                            res === 'dup'
                              ? '이미 Tab 1 달력에 등록된 일정입니다.'
                              : `Tab 1 D-Day에 등록했습니다. (${item.ddayDate})`,
                            res === 'dup' ? 'warning' : 'success',
                          );
                        }}
                      />
                    )}
                    {href && (
                      <Button
                        label="↗"
                        size="sm"
                        variant="ghost"
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    )}
                  </HStack>
                </div>
              );
            })}
          </div>
        </VStack>
      </Card>
    </div>
  );
}
