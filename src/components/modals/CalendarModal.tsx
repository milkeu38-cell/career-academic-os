import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  computeLanguageTtlInfo,
  findExamPeriodConflict,
  formatYmd,
  parseDeadlineDate,
  safeUrl,
} from '../../core/utils';
import {CALENDAR_OFFICIAL_EVENTS, TAB_LABEL_MAP} from '../../data/schedule_official';
import {
  useFeedActions,
  useFeedState,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {CalendarEventView} from '../../types/domain';
import {Icon} from '../ui/Icon';
import {EmptyState} from '../ui/Primitives';

const FILTER_BUTTONS = [
  {key: 'all', label: '전체'},
  {key: 'dday', label: '내 D-Day'},
  {key: 'sejong', label: '세종대 학사'},
  {key: 'exam', label: '자격·행사'},
  {key: 'tracker', label: '지원마감'},
];

function CalendarModalContent() {
  const {setIsCalendarOpen, navigateTo, showNotice} = useUiActions();
  const {ddays, appTracker, activities, profile, bookmarkedLabs} = useFeedState();
  const {addDdayEntry} = useFeedActions();
  const {archive} = usePortfolioState();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState('');
  const [filter, setFilter] = useState('all');

  const allEvents = useMemo<CalendarEventView[]>(() => {
    const events: CalendarEventView[] = [];
    const ddayKeys = new Set<string>();
    const seenTrackerKeys = new Set<string>();

    ddays.forEach((d) => {
      if (!d.date) return;
      ddayKeys.add(`${d.title}|${d.date}`);
      events.push({
        start: d.date,
        end: d.date,
        title: d.title,
        type: 'dday',
        typeLabel: '내 D-Day',
        source: d.source || '저장된 일정',
        url: safeUrl(d.url),
        internalTab: d.internalTab || '',
        internalSubTab: d.internalSubTab || '',
        inDday: true,
      });
    });

    CALENDAR_OFFICIAL_EVENTS.forEach((ev) => {
      if (ddayKeys.has(`${ev.title}|${ev.start}`)) return;
      const conflictNote = findExamPeriodConflict(ev);
      const isSeniorCert = ev.type === 'exam' && /기사/.test(ev.title) && profile.grade === '2';
      const gateNote = isSeniorCert
        ? '4학년(2029) 응시 참고'
        : ev.type === 'exam' && /(ADsP|한능검|SEMICON)/.test(ev.title)
          ? '2학년 응시 가능'
          : '';
      events.push({
        ...ev,
        typeLabel: ev.type === 'sejong' ? '세종대 학사' : '자격·행사',
        conflictNote,
        gateNote,
        url: safeUrl(ev.url),
        inDday: false,
      });
    });

    archive.forEach((arc) => {
      const ttl = computeLanguageTtlInfo(arc);
      if (!ttl) return;
      const ttlTitle = `[어학만료·2년TTL] ${arc.title} (취득 ${ttl.acquiredYmd})`;
      if (ddayKeys.has(`${ttlTitle}|${ttl.expYmd}`)) return;
      events.push({
        start: ttl.expYmd,
        end: ttl.expYmd,
        title: ttlTitle,
        type: 'exam',
        typeLabel: '어학 만료',
        source: '아카이브 TTL',
        url: '',
        internalTab: 'os',
        internalSubTab: '',
        inDday: false,
        conflictNote: ttl.remDays <= 180 ? '만료 임박 — 공채 전 재응시 검토' : '',
      });
    });

    Object.values(appTracker).forEach((tr) => {
      if (!tr?.deadlineDate) return;
      const key = `${tr.title || tr.source}|${tr.deadlineDate}`;
      seenTrackerKeys.add(key);
      events.push({
        start: tr.deadlineDate,
        end: tr.deadlineDate,
        title: `[추적마감·${tr.status || '관심'}] ${tr.title || tr.source || '공고'}`,
        type: 'tracker',
        typeLabel: '추적 마감',
        source: tr.source || '트래커',
        url: safeUrl(tr.url),
        internalTab: 'activity',
        internalSubTab: '',
        inDday: ddayKeys.has(
          `[${tr.status || '마감'}] ${String(tr.title || '').slice(0, 32)}|${tr.deadlineDate}`,
        ),
      });
    });

    activities.forEach((act) => {
      if (!act.deadline) return;
      const ymd = parseDeadlineDate(act.deadline);
      if (!ymd) return;
      const key = `${act.title || act.source}|${ymd}`;
      if (seenTrackerKeys.has(key)) return;
      seenTrackerKeys.add(key);
      events.push({
        start: ymd,
        end: ymd,
        title: `[마감·${act.source || '공고'}] ${act.title}`,
        type: 'tracker',
        typeLabel: '공고 마감',
        source: act.source || '공고 허브',
        url: safeUrl(act.url),
        internalTab: 'activity',
        internalSubTab: '',
        inDday: ddayKeys.has(`[마감] ${String(act.title || '').slice(0, 32)}|${ymd}`),
      });
    });

    return events.sort((a, b) => a.start.localeCompare(b.start));
  }, [ddays, archive, appTracker, activities, profile.grade]);

  const ymOptions = useMemo(() => {
    const maxEvYear = allEvents.reduce(
      (mx, e) => Math.max(mx, Number((e.end || e.start || '2027').slice(0, 4)) || 2027),
      2027,
    );
    const endYear = Math.min(2030, Math.max(2027, maxEvYear));
    const opts: Array<{value: string; label: string}> = [];
    for (let y = 2026; y <= endYear; y++) {
      const mStart = y === 2026 ? 12 : 1;
      for (let m = mStart; m <= 12; m++) {
        opts.push({
          value: `${y}-${String(m).padStart(2, '0')}`,
          label: `${y}년 ${m}월`,
        });
      }
    }
    const curVal = `${year}-${String(month).padStart(2, '0')}`;
    if (!opts.some((o) => o.value === curVal)) {
      opts.unshift({value: curVal, label: `${year}년 ${month}월`});
    }
    return opts;
  }, [allEvents, year, month]);

  const filteredEvents = useMemo(
    () => allEvents.filter((ev) => filter === 'all' || ev.type === filter),
    [allEvents, filter],
  );

  const todayYmd = formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(year, month - 1, 1).getDay();
  const monthStart = formatYmd(year, month, 1);
  const monthEnd = formatYmd(year, month, daysInMonth);
  const monthEvents = filteredEvents.filter(
    (ev) => ev.end >= monthStart && ev.start <= monthEnd,
  );
  const activeList = selectedDate
    ? monthEvents.filter((ev) => ev.start <= selectedDate && selectedDate <= ev.end)
    : monthEvents;

  const shiftMonth = (delta: number) => {
    let y = year;
    let m = month + delta;
    if (m < 1) {
      y -= 1;
      m = 12;
    } else if (m > 12) {
      y += 1;
      m = 1;
    }
    setYear(y);
    setMonth(m);
    setSelectedDate('');
  };

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const curMonth = todayMidnight.getMonth() + 1;
  const isBreakSeason = [12, 1, 2, 7, 8].includes(curMonth);

  return (
    <Dialog
      isOpen
      onOpenChange={setIsCalendarOpen}
      width={1080}
      maxHeight="min(90dvh, 840px)"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name="calendar" size={16} />
              </span>
            }
            title="통합 일정 달력"
            subtitle="세종대 공식 학사 · 자격증 · 어학 TTL · 공고 마감"
            onOpenChange={setIsCalendarOpen}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <div className="os-cal-split">
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                  <HStack gap={1.5} vAlign="center" wrap="wrap">
                    <Button
                      label="이전"
                      icon={<Icon name="chevronLeft" size={14} />}
                      size="sm"
                      onClick={() => shiftMonth(-1)}
                    />
                    <Selector
                      label="연-월 선택"
                      isLabelHidden
                      size="sm"
                      width={130}
                      value={`${year}-${String(month).padStart(2, '0')}`}
                      onChange={(val) => {
                        if (!val) return;
                        const [y, m] = val.split('-').map(Number);
                        if (y && m) {
                          setYear(y);
                          setMonth(m);
                          setSelectedDate('');
                        }
                      }}
                      options={ymOptions}
                    />
                    <Button
                      label="다음"
                      endContent={<Icon name="chevronRight" size={14} />}
                      size="sm"
                      onClick={() => shiftMonth(1)}
                    />
                    <Button
                      label="오늘"
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const n = new Date();
                        setYear(n.getFullYear());
                        setMonth(n.getMonth() + 1);
                        setSelectedDate(formatYmd(n.getFullYear(), n.getMonth() + 1, n.getDate()));
                      }}
                    />
                  </HStack>

                  <div className="os-chip-row">
                    {FILTER_BUTTONS.map((fb) => (
                      <Button
                        key={fb.key}
                        label={fb.label}
                        size="sm"
                        variant={filter === fb.key ? 'primary' : 'secondary'}
                        onClick={() => setFilter(fb.key)}
                      />
                    ))}
                  </div>
                </HStack>

                <div className="os-cal-weekdays">
                  <span>일</span>
                  <span>월</span>
                  <span>화</span>
                  <span>수</span>
                  <span>목</span>
                  <span>금</span>
                  <span>토</span>
                </div>

                <div className="os-cal-grid">
                  {Array.from({length: firstDow}).map((_, idx) => (
                    <div key={`e-${idx}`} className="os-cal-day is-empty" />
                  ))}
                  {Array.from({length: daysInMonth}).map((_, idx) => {
                    const d = idx + 1;
                    const ymd = formatYmd(year, month, d);
                    const dayEvs = monthEvents.filter((ev) => ev.start <= ymd && ymd <= ev.end);
                    const cls = [
                      'os-cal-day',
                      ymd === todayYmd ? 'is-today' : '',
                      ymd === selectedDate ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <button
                        key={ymd}
                        type="button"
                        className={cls}
                        onClick={() => setSelectedDate((prev) => (prev === ymd ? '' : ymd))}
                      >
                        <Text type="label" size="sm" weight="bold">
                          <span className="os-num">{d}</span>
                        </Text>
                        {dayEvs.slice(0, 2).map((ev, ei) => (
                          <span
                            key={ei}
                            className={`os-cal-pill ev-${ev.type}`}
                            title={ev.conflictNote ? `${ev.title} (${ev.conflictNote})` : ev.title}
                          >
                            {ev.conflictNote ? '[충돌] ' : ''}
                            {ev.title}
                          </span>
                        ))}
                        {dayEvs.length > 2 && (
                          <Text type="supporting" size="sm" color="secondary">
                            <span className="os-num">+{dayEvs.length - 2}건</span>
                          </Text>
                        )}
                      </button>
                    );
                  })}
                </div>
              </VStack>

              <div className="os-cal-events-pane">
                {isBreakSeason && (
                  <Banner status="info" title="방학 골든타임 점검">
                    <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                      <Text type="body" size="sm">
                        SEMICON 등록 · ADsP · 연구실({bookmarkedLabs.length}) · 수강 시뮬레이터를 점검하세요.
                      </Text>
                      <Button
                        label="시뮬레이터"
                        endContent={<Icon name="arrowUpRight" size={13} />}
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setIsCalendarOpen(false);
                          navigateTo('academy', 'simulator');
                        }}
                      />
                    </HStack>
                  </Banner>
                )}

                <HStack hAlign="between" vAlign="center">
                  <Text type="label" weight="bold" size="base">
                    {selectedDate
                      ? `${selectedDate} 일정 (${activeList.length}건)`
                      : `${year}년 ${month}월 전체 일정 (${activeList.length}건)`}
                  </Text>
                  {selectedDate && (
                    <Button label="월 전체" size="sm" onClick={() => setSelectedDate('')} />
                  )}
                </HStack>

                {activeList.length === 0 ? (
                  <EmptyState
                    icon="calendar"
                    title="등록된 일정이 없습니다"
                    compact
                  />
                ) : (
                  activeList.map((ev, idx) => {
                    const periodText = ev.start === ev.end ? ev.start : `${ev.start} ~ ${ev.end}`;
                    const tabKey = ev.internalSubTab
                      ? `${ev.internalTab}:${ev.internalSubTab}`
                      : ev.internalTab;
                    const tabLabel = TAB_LABEL_MAP[tabKey] || '';
                    const badgeVar =
                      ev.type === 'dday'
                        ? 'info'
                        : ev.type === 'sejong'
                          ? 'success'
                          : ev.type === 'exam'
                            ? 'warning'
                            : 'error';
                    return (
                      <Card key={`${ev.title}-${ev.start}-${idx}`} padding={3}>
                        <VStack gap={1.5}>
                          <div className="os-chip-row">
                            <Badge label={ev.typeLabel} variant={badgeVar} />
                            <Badge label={periodText} variant="neutral" />
                            {ev.gateNote && (
                              <Badge
                                label={ev.gateNote}
                                variant={ev.gateNote.includes('가능') ? 'success' : 'warning'}
                              />
                            )}
                            {ev.conflictNote && (
                              <Badge
                                label={ev.conflictNote}
                                icon={<Icon name="alertTriangle" size={11} />}
                                variant="error"
                              />
                            )}
                          </div>
                          <Text type="body" size="sm" weight="bold">
                            {ev.title}
                          </Text>
                          <HStack gap={1.5} wrap="wrap" vAlign="center">
                            {tabLabel && (
                              <Button
                                label={tabLabel}
                                endContent={<Icon name="arrowUpRight" size={13} />}
                                size="sm"
                                onClick={() => {
                                  setIsCalendarOpen(false);
                                  navigateTo(ev.internalTab, ev.internalSubTab);
                                }}
                              />
                            )}
                            {ev.url && (
                              <a
                                href={ev.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="os-ext-link"
                              >
                                <span>공식 링크</span>
                                <Icon name="externalLink" size={12} />
                              </a>
                            )}
                            {ev.inDday ? (
                              <Badge label="등록됨" variant="success" />
                            ) : (
                              <Button
                                label="D-Day 추가"
                                icon={<Icon name="plus" size={13} />}
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  const res = addDdayEntry(ev.title, ev.start, {
                                    url: ev.url,
                                    internalTab: ev.internalTab,
                                    internalSubTab: ev.internalSubTab,
                                    source: ev.source,
                                  });
                                  showNotice(
                                    res === 'dup'
                                      ? '이미 내 D-Day에 등록된 일정입니다.'
                                      : '내 D-Day에 추가했습니다.',
                                    res === 'dup' ? 'warning' : 'success',
                                  );
                                }}
                              />
                            )}
                          </HStack>
                        </VStack>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end">
              <Button label="닫기" variant="ghost" onClick={() => setIsCalendarOpen(false)} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function CalendarModal() {
  const {isCalendarOpen} = useUiState();
  if (!isCalendarOpen) return null;
  return <CalendarModalContent />;
}
