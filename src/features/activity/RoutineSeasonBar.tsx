import {useMemo} from 'react';
import {Icon} from '../../components/ui/Icon';
import {PopoverMenu, StatusDot} from '../../components/ui/Primitives';
import {safeUrl} from '../../core/utils';
import {useFeedActions, useFeedState, useUiActions} from '../../state/CareerOsContext';
import {getActiveSeasonChecks} from '../../utils/careerHubHelpers';

/**
 * Tab 4 compact JOBDA & Season Check Popover Button.
 * Keeps top canvas free so the Opportunity Inbox starts immediately.
 */
export function RoutineSeasonBar() {
  const {routineTracker} = useFeedState();
  const {incrementJobdaCount, addDdayEntry} = useFeedActions();
  const {showNotice} = useUiActions();

  const jobda = routineTracker.jobdaMonthlyCount;
  const target = jobda.target || 5;
  const pct = Math.min(100, Math.round((jobda.count / target) * 100));
  const seasonItems = useMemo(() => getActiveSeasonChecks(), []);
  const activeSeasons = seasonItems.filter((s) => s.isActiveNow).length;

  return (
    <PopoverMenu
      ariaLabel="JOBDA 월간 연습 및 시즌 알림"
      align="end"
      width={340}
      trigger={({toggle, isOpen, triggerId, menuId}) => (
        <button
          id={triggerId}
          type="button"
          className={`os-btn is-xs${isOpen ? ' is-active' : ''}`}
          aria-expanded={isOpen}
          aria-controls={menuId}
          onClick={toggle}
          title="JOBDA AI 역검 월간 연습 카운터 및 취업 시즌 알림"
        >
          <StatusDot
            tone={jobda.count >= target ? 'success' : activeSeasons > 0 ? 'warning' : 'accent'}
            size={6}
          />
          <span className="os-num">
            JOBDA {jobda.count}/{target}
          </span>
          <Icon name="chevronDown" size={12} />
        </button>
      )}
    >
      <div style={{padding: '10px', display: 'flex', flexDirection: 'column', gap: '12px'}}>
        {/* JOBDA Monthly Counter */}
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'}}>
            <div>
              <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                JOBDA AI 역검 ({jobda.monthKey})
              </div>
              <div className="os-meta-line os-num">
                월간 목표 {jobda.count}/{target}회
                {jobda.history.length > 0 ? ` · 전월 ${jobda.history[0].count}회` : ''}
              </div>
            </div>
            <div style={{display: 'flex', gap: '4px'}}>
              <button
                type="button"
                className="os-btn is-xs is-icon"
                disabled={jobda.count <= 0}
                aria-label="JOBDA 횟수 감소"
                onClick={() => incrementJobdaCount(-1)}
              >
                <Icon name="minus" size={12} />
              </button>
              <button
                type="button"
                className="os-btn is-xs is-primary"
                onClick={() => {
                  incrementJobdaCount(1);
                  showNotice(
                    jobda.count + 1 >= target
                      ? `${jobda.monthKey} JOBDA 목표(${target}회)를 달성했습니다.`
                      : `JOBDA AI 역검 ${jobda.count + 1}/${target}회 기록 완료`,
                    'success',
                  );
                }}
              >
                <Icon name="plus" size={12} />
                <span>1회</span>
              </button>
            </div>
          </div>

          <div style={{height: '4px', background: 'var(--os-bg-active)', borderRadius: '999px', overflow: 'hidden'}}>
            <div
              style={{
                height: '100%',
                width: `${pct}%`,
                background: jobda.count >= target ? 'var(--os-success)' : 'var(--os-accent)',
                transition: 'width 200ms var(--os-ease-snap)',
              }}
            />
          </div>

          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
            <span className="os-meta-line">매월 1일 자동 리셋</span>
            <a
              href={safeUrl('https://www.jobda.im/')}
              target="_blank"
              rel="noopener noreferrer"
              className="os-ext-link"
              style={{padding: '1px 4px'}}
            >
              <span>JOBDA 열기</span>
              <Icon name="externalLink" size={11} />
            </a>
          </div>
        </div>

        {/* Active Season Alerts */}
        <div
          style={{
            borderTop: '1px solid var(--os-border-hairline)',
            paddingTop: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
            <span style={{fontSize: '0.75rem', fontWeight: 600, color: 'var(--os-ink-secondary)'}}>
              취업 시즌 알림
            </span>
            <span className="os-meta-line os-num">활성 {activeSeasons}건</span>
          </div>

          {seasonItems.map((item) => {
            const href = safeUrl(item.url);
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '6px 8px',
                  borderRadius: 'var(--os-r-sm)',
                  border: '1px solid var(--os-border-hairline)',
                  background: item.isActiveNow ? 'var(--os-warning-tint)' : 'var(--os-bg-surface)',
                }}
              >
                <div style={{minWidth: 0, flex: 1}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                    <StatusDot tone={item.isActiveNow ? 'warning' : 'neutral'} size={5} />
                    <span style={{fontSize: '0.77rem', fontWeight: 600, color: 'var(--os-ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                      {item.label}
                    </span>
                  </div>
                  <div className="os-meta-line">{item.windowText} · {item.note}</div>
                </div>
                <div style={{display: 'flex', gap: '3px', flexShrink: 0}}>
                  {item.ddayDate && item.ddayTitle && (
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost is-icon"
                      title="홈 D-Day 달력 등록"
                      aria-label={`${item.label} 달력 등록`}
                      onClick={() => {
                        const res = addDdayEntry(item.ddayTitle!, item.ddayDate!, {
                          url: href,
                          internalTab: 'activity',
                          source: '시즌 체크',
                        });
                        showNotice(
                          res === 'dup'
                            ? '이미 달력에 등록된 일정입니다.'
                            : `홈 D-Day에 등록했습니다. (${item.ddayDate})`,
                          res === 'dup' ? 'warning' : 'success',
                        );
                      }}
                    >
                      <Icon name="calendar" size={12} />
                    </button>
                  )}
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="os-btn is-xs is-ghost is-icon"
                      title={`${item.label} 열기`}
                      aria-label={`${item.label} 새 탭 열기`}
                    >
                      <Icon name="externalLink" size={12} />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PopoverMenu>
  );
}
