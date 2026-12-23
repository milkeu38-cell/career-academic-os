import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {
  computePersonalFitMeta,
  findMatchingStarDrafts,
  inferStageFit,
  isCareerActionableActivity,
  matchActivityToJob,
} from '../../core/diagnosisEngine';
import {csvSafeCell, downloadTextFile, safeUrl} from '../../core/utils';
import {useCareerOs} from '../../state/CareerOsContext';
import type {ActivityItem, ActivitySnapshot, ActivitySourceType} from '../../types/domain';

const TRACK_STATUSES = ['관심', '지원예정', '서류제출', '면접', '합격', '불합격', '보류'];
const ACTIVE_KEEP_STATUSES = new Set(['지원예정', '서류제출', '면접', '합격']);

const META_MAP: Record<ActivitySourceType, {badge: string; btn: string}> = {
  official: {badge: '🏢 공식 포털', btn: '사이트 ↗'},
  school: {badge: '🏫 학과 공지', btn: '공지 ↗'},
  saramin: {badge: '💼 사람인', btn: '공고 ↗'},
  news: {badge: '📰 뉴스', btn: '원문 ↗'},
  manual: {badge: '📌 수동 등록', btn: '링크 ↗'},
};

export function ActivityTab() {
  const {
    activities,
    activitiesUpdatedAt,
    activitiesLoadError,
    schoolScanInfo,
    schoolBoardUrl,
    saraminMeta,
    activitySearch,
    setActivitySearch,
    appTracker,
    upsertTrackerEntry,
    removeTrackerEntry,
    profile,
    bookmarkedLabs,
    allCourses,
    grades,
    starVault,
    setTrackModalState,
    launchAiFromActivity,
    showNotice,
  } = useCareerOs();

  const [stageMode, setStageMode] = useState<'all' | 'now_2nd' | 'future_jd' | 'school_notice'>('all');
  const [sourceType, setSourceType] = useState('all');
  const [category, setCategory] = useState('전체');
  const [tierFilter, setTierFilter] = useState('all');
  const [trackerFilter, setTrackerFilter] = useState('all');
  const [scoreCutoff, setScoreCutoff] = useState(70);
  const [usePersonalFit, setUsePersonalFit] = useState(true);

  const isTrackingMode = trackerFilter !== 'all';

  const mergedPool = useMemo<ActivityItem[]>(() => {
    const existingIds = new Set(activities.map((a) => a.id));
    const list: ActivityItem[] = [...activities];
    Object.values(appTracker).forEach((entry) => {
      if (!entry || !entry.id || !entry.status) return;
      if (existingIds.has(entry.id)) return;
      if (isTrackingMode || entry.isManual || ACTIVE_KEEP_STATUSES.has(entry.status)) {
        const snap = entry.snapshot;
        list.unshift({
          id: entry.id,
          source_type: entry.isManual ? 'manual' : snap?.source_type || entry.sourceType || 'news',
          stage_fit: snap?.stage_fit || 'now_2nd',
          category: snap?.category || entry.category || '장비/현장',
          title: snap?.title || entry.title || '(제목 없음)',
          source: snap?.source || entry.source || (entry.isManual ? '수동 등록' : '과거 공고'),
          tags: entry.isManual
            ? ['수동등록']
            : [...new Set([...(snap?.tags || []), '보관스냅샷'])],
          deadline: entry.deadlineDate
            ? `마감 ${entry.deadlineDate}`
            : snap?.deadline || (entry.isManual ? '수동 등록' : '스냅샷 보존'),
          summary:
            snap?.summary ||
            (entry.memo ? `메모: ${entry.memo}` : '원본 피드에서 내려간 공고의 보존 스냅샷입니다.'),
          url: safeUrl(snap?.url || entry.url),
          match_score: typeof snap?.match_score === 'number' ? snap.match_score : 85,
          match_reason: entry.isManual
            ? '직접 등록한 관심/지원 공고'
            : snap?.match_reason || '스냅샷으로 영구 보존된 추적 공고',
          _isOrphanSnapshot: !entry.isManual,
        });
      }
    });
    return list;
  }, [activities, appTracker, isTrackingMode]);

  const stageCounts = useMemo(() => {
    const c = {all: mergedPool.length, now_2nd: 0, future_jd: 0, school_notice: 0};
    mergedPool.forEach((a) => {
      c[inferStageFit(a)]++;
    });
    return c;
  }, [mergedPool]);

  const saraminCount = useMemo(
    () => mergedPool.filter((x) => x.source_type === 'saramin').length,
    [mergedPool],
  );
  const officialCount = mergedPool.filter((x) => (x.source_type || 'official') === 'official').length;
  const schoolCount = mergedPool.filter((x) => x.source_type === 'school').length;
  const newsCount = mergedPool.filter((x) => x.source_type === 'news').length;

  const trackerCounts = useMemo(() => {
    const entries = Object.values(appTracker).filter((e) => e && e.status);
    const liveIds = new Set(activities.map((a) => a.id));
    const counts: Record<string, number> = Object.fromEntries(
      TRACK_STATUSES.map((st) => [st, 0]),
    );
    entries.forEach((e) => {
      if (counts[e.status] !== undefined) counts[e.status]++;
    });
    const orphanCount = entries.filter((e) => !e.isManual && !liveIds.has(e.id)).length;
    const hasSenior = ['서류제출', '면접', '합격', '불합격'].some((st) => counts[st] > 0);
    return {entries, counts, orphanCount, hasSenior};
  }, [appTracker, activities]);

  const shownStatuses =
    profile.grade === '2' && !trackerCounts.hasSenior
      ? ['관심', '지원예정', '보류']
      : TRACK_STATUSES;

  const finalItems = useMemo(() => {
    const kw = activitySearch.trim().toLowerCase();
    const enriched = mergedPool.map((act) => {
      const stageFit = inferStageFit(act);
      const jobMatch = matchActivityToJob(act, allCourses, grades);
      const fit = computePersonalFitMeta(act, profile, bookmarkedLabs, jobMatch);
      const effectiveScore = usePersonalFit ? fit.personalScore : fit.baseScore;
      const starMatches = findMatchingStarDrafts(act, jobMatch, starVault);
      return {act, stageFit, jobMatch, fit, effectiveScore, starMatches};
    });

    const filtered = enriched.filter(({act, stageFit}) => {
      const tr = appTracker[act.id];
      const st = tr?.status || '';
      if (trackerFilter === 'tracked' && !st) return false;
      if (trackerFilter === 'orphan' && !act._isOrphanSnapshot) return false;
      if (
        isTrackingMode &&
        trackerFilter !== 'tracked' &&
        trackerFilter !== 'orphan' &&
        st !== trackerFilter
      ) {
        return false;
      }
      if (!isTrackingMode && stageMode !== 'all' && stageFit !== stageMode) return false;
      const sType = act.source_type || 'official';
      if (sourceType !== 'all' && sType !== sourceType) return false;
      if (category !== '전체' && act.category !== category) return false;
      const hay = `${act.title} ${act.summary} ${act.source} ${act.match_reason || ''} ${tr?.memo || ''} ${(act.tags || []).join(' ')}`.toLowerCase();
      return !kw || hay.includes(kw);
    });

    if (usePersonalFit) {
      filtered.sort(
        (a, b) => b.effectiveScore - a.effectiveScore || b.fit.baseScore - a.fit.baseScore,
      );
    }

    return isTrackingMode
      ? filtered
      : filtered.filter(
          (x) =>
            tierFilter === 'all' ||
            (tierFilter === 'high'
              ? x.effectiveScore >= scoreCutoff
              : x.effectiveScore < scoreCutoff),
        );
  }, [
    mergedPool,
    allCourses,
    grades,
    profile,
    bookmarkedLabs,
    usePersonalFit,
    starVault,
    appTracker,
    trackerFilter,
    isTrackingMode,
    stageMode,
    sourceType,
    category,
    activitySearch,
    tierFilter,
    scoreCutoff,
  ]);

  const showSaraminAttr =
    sourceType === 'saramin' || finalItems.some((x) => x.act.source_type === 'saramin');

  const handleQuickStatus = (act: ActivityItem, statusVal: string) => {
    const prev = appTracker[act.id];
    if (!statusVal) {
      if (prev?.memo || prev?.appliedDate || prev?.deadlineDate) {
        upsertTrackerEntry({...prev, status: '', updatedAt: new Date().toISOString()});
      } else {
        removeTrackerEntry(act.id);
      }
      return;
    }
    const snapshot: ActivitySnapshot | null = act._isOrphanSnapshot
      ? prev?.snapshot || null
      : {
          title: act.title,
          source: act.source,
          source_type: act.source_type || 'official',
          stage_fit: act.stage_fit || inferStageFit(act),
          category: act.category,
          deadline: act.deadline,
          summary: act.summary,
          url: safeUrl(act.url),
          tags: (act.tags || []).filter((t) => t !== '보관스냅샷').slice(0, 6),
          match_score: typeof act.match_score === 'number' ? act.match_score : 85,
          match_reason: act.match_reason || '',
          capturedAt: prev?.snapshot?.capturedAt || new Date().toISOString(),
        };
    upsertTrackerEntry({
      ...(prev || {}),
      id: act.id,
      status: statusVal,
      title: prev?.title || snapshot?.title || act.title,
      source: prev?.source || snapshot?.source || act.source,
      sourceType: prev?.sourceType || snapshot?.source_type || act.source_type || 'official',
      category: prev?.category || snapshot?.category || act.category,
      url: prev?.url || snapshot?.url || act.url || '',
      isManual: Boolean(prev?.isManual || act.source_type === 'manual'),
      snapshot,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportCsv = () => {
    const entries = trackerCounts.entries;
    if (!entries.length) {
      showNotice('내보낼 추적 기록이 없습니다.', 'warning');
      return;
    }
    const header = ['상태', '분야', '출처/기업', '공고명', '지원일', '마감일', '메모', 'URL', '수정시각'];
    const rows = entries
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map((e) => {
        const snap = e.snapshot;
        return [
          e.status,
          e.category || snap?.category || '',
          e.source || snap?.source || '',
          e.title || snap?.title || '',
          e.appliedDate || '',
          e.deadlineDate || '',
          e.memo || '',
          e.url || snap?.url || '',
          (e.updatedAt || '').slice(0, 10),
        ]
          .map(csvSafeCell)
          .join(',');
      });
    downloadTextFile(
      `sejong-applications-${new Date().toISOString().slice(0, 10)}.csv`,
      '\uFEFF' + [header.map(csvSafeCell).join(','), ...rows].join('\r\n'),
      'text/csv;charset=utf-8;',
    );
    showNotice('지원 현황 CSV를 내보냈습니다.', 'success');
  };

  return (
    <VStack gap={4}>
      <Card padding={3} variant="muted">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text type="label" weight="bold" size="sm">
              🤖 통합 수집 &amp; 채점:
            </Text>
            <Badge label={activitiesUpdatedAt} variant="purple" />
          </HStack>
          <Text type="supporting" color="secondary" size="sm">
            {schoolScanInfo ? `🏫 ${schoolScanInfo}` : ''}
            {saraminMeta.loadedFromLocal ? `  |  🔒 사람인 로컬 피드: ${saraminMeta.info}` : ''}
          </Text>
        </HStack>
      </Card>

      <Card padding={5} elevation="low">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <Heading level={2}>📢 학년 단계별 공고 · JD 역산 &amp; 지원 트래커</Heading>
              <Text type="supporting" color="secondary" size="sm">
                2학년 도전(무료 실습·행사), 미래 JD 역산, 교내 필독 공고와 지원 상태를 한곳에서 관리합니다.
              </Text>
            </VStack>
            <HStack gap={1.5} wrap="wrap">
              <Badge
                label={
                  stageMode === 'now_2nd'
                    ? '🎯 2학년 참여 가능'
                    : stageMode === 'future_jd'
                      ? '🔭 2년 뒤 JD 역산'
                      : stageMode === 'school_notice'
                        ? '🏫 학사·ABEEK 필독'
                        : `${profile.grade}학년 맞춤 허브`
                }
                variant="purple"
              />
              <Button
                label="+ 수동 등록"
                size="sm"
                variant="primary"
                onClick={() => setTrackModalState({open: true, isManual: true})}
              />
              <Button label="📊 CSV" size="sm" onClick={handleExportCsv} />
            </HStack>
          </HStack>

          <SegmentedControl
            label="공고 목적 단계"
            size="sm"
            value={stageMode}
            onChange={(v) => setStageMode(v as typeof stageMode)}
          >
            <SegmentedControlItem value="all" label={`📋 전체 (${stageCounts.all})`} />
            <SegmentedControlItem value="now_2nd" label={`🎯 2학년 도전 (${stageCounts.now_2nd})`} />
            <SegmentedControlItem value="future_jd" label={`🔭 미래 JD (${stageCounts.future_jd})`} />
            <SegmentedControlItem value="school_notice" label={`🏫 교내 필독 (${stageCounts.school_notice})`} />
          </SegmentedControl>

          {/* Tracker pipeline chips */}
          <div className="os-chip-row">
            <Button
              label={`전체 보기 ${mergedPool.length}`}
              size="sm"
              variant={trackerFilter === 'all' ? 'primary' : 'secondary'}
              onClick={() => setTrackerFilter('all')}
            />
            <Button
              label={`📌 추적중 ${trackerCounts.entries.length}`}
              size="sm"
              variant={trackerFilter === 'tracked' ? 'primary' : 'secondary'}
              onClick={() => setTrackerFilter('tracked')}
            />
            {shownStatuses.map((st) => (
              <Button
                key={st}
                label={`${st} ${trackerCounts.counts[st]}`}
                size="sm"
                variant={trackerFilter === st ? 'primary' : 'secondary'}
                onClick={() => setTrackerFilter(st)}
              />
            ))}
            {trackerCounts.orphanCount > 0 && (
              <Button
                label={`📦 보관스냅샷 ${trackerCounts.orphanCount}`}
                size="sm"
                variant={trackerFilter === 'orphan' ? 'primary' : 'secondary'}
                onClick={() => setTrackerFilter('orphan')}
              />
            )}
          </div>

          {/* Unified filter bar */}
          <div className="os-grid-4">
            <TextInput
              label="공고 검색"
              isLabelHidden
              size="sm"
              startIcon="search"
              hasClear
              value={activitySearch}
              onChange={setActivitySearch}
              placeholder="공고 · 기업 · 직무 검색..."
            />
            <Selector
              label="출처 필터"
              isLabelHidden
              size="sm"
              value={sourceType}
              onChange={(v) => v && setSourceType(v)}
              options={[
                {value: 'all', label: `출처: 전체 (${mergedPool.length})`},
                {value: 'official', label: `🏢 공식 (${officialCount})`},
                {value: 'school', label: `🏫 학교 (${schoolCount})`},
                ...(saraminCount > 0
                  ? [{value: 'saramin', label: `💼 사람인 (${saraminCount})`}]
                  : []),
                {value: 'news', label: `📰 뉴스 (${newsCount})`},
              ]}
            />
            <Selector
              label="분야 필터"
              isLabelHidden
              size="sm"
              value={category}
              onChange={(v) => v && setCategory(v)}
              options={[
                {value: '전체', label: '분야: 전체'},
                {value: '반도체/공정', label: '반도체/공정'},
                {value: '장비/현장', label: '장비/현장'},
                {value: '교내/연구', label: '교내/연구'},
                {value: '자격/어학', label: '자격/어학'},
              ]}
            />
            <HStack gap={1.5}>
              <div style={{flex: 1}}>
                <Selector
                  label="등급 필터"
                  isLabelHidden
                  size="sm"
                  value={tierFilter}
                  onChange={(v) => v && setTierFilter(v)}
                  options={[
                    {value: 'all', label: '등급: 전체'},
                    {value: 'high', label: `🔥 강력추천 ${scoreCutoff}+`},
                    {value: 'explore', label: `🗂️ 참고·탐색 <${scoreCutoff}`},
                  ]}
                />
              </div>
              <Button
                label={usePersonalFit ? '✨ 맞춤 ON' : '맞춤 OFF'}
                size="sm"
                variant={usePersonalFit ? 'primary' : 'secondary'}
                onClick={() => setUsePersonalFit((v) => !v)}
              />
            </HStack>
          </div>

          <Collapsible
            defaultIsOpen={false}
            trigger={
              <Text type="supporting" weight="bold" size="sm">
                🎚️ 추천 점수 기준선 조정 ({scoreCutoff}점)
              </Text>
            }
          >
            <div style={{paddingTop: '10px', maxWidth: '380px'}}>
              <Slider
                label={`강력추천 커트라인: ${scoreCutoff}점`}
                min={50}
                max={90}
                step={5}
                value={scoreCutoff}
                onChange={(v: number | [number, number]) =>
                  typeof v === 'number' && setScoreCutoff(v)
                }
              />
            </div>
          </Collapsible>

          {showSaraminAttr && (
            <Banner status="info" title="사람인 Open API 연동 공고 포함 (로컬 전용 피드)">
              <Link href={saraminMeta.url} isExternalLink size="sm">
                {saraminMeta.attribution} ↗
              </Link>
            </Banner>
          )}

          {activitiesLoadError ? (
            <Banner status="warning" title="공고 피드(activities.json)를 불러오지 못했습니다.">
              <Text type="supporting" size="sm">
                Vite 개발 서버(`npm run dev`)에서 `web/activities.json`이 자동 서빙됩니다. `python bot/crawler.py` 실행 여부를 확인하세요.
              </Text>
            </Banner>
          ) : finalItems.length === 0 ? (
            sourceType === 'school' && !isTrackingMode ? (
              <Banner status="info" title="세종대 AI융합전자 공지사항 자동 감시 중">
                <Link href={safeUrl(schoolBoardUrl) || '#'} isExternalLink size="sm">
                  학과 게시판 열기 ↗
                </Link>
              </Banner>
            ) : (
              <Text type="supporting" color="secondary" size="sm">
                현재 필터 조건에 해당하는 공고가 없습니다.
              </Text>
            )
          ) : (
            <VStack gap={2}>
              {finalItems.map(({act, stageFit, jobMatch, fit, effectiveScore, starMatches}) => {
                const sType = act.source_type || 'official';
                const meta = META_MAP[sType] || META_MAP.official;
                const isHigh = effectiveScore >= scoreCutoff;
                const tr = appTracker[act.id];
                const st = tr?.status || '';
                const linkHref = safeUrl(act.url);
                const actionable = isCareerActionableActivity(act);
                const is2ndFutureJd = profile.grade === '2' && stageFit === 'future_jd';
                const deltaLbl =
                  usePersonalFit && fit.delta !== 0
                    ? ` (${fit.delta > 0 ? `+${fit.delta}` : fit.delta})`
                    : '';

                return (
                  <Card
                    key={act.id}
                    padding={4}
                    variant={st ? 'purple' : isHigh ? 'muted' : 'default'}
                  >
                    <HStack hAlign="between" vAlign="start" gap={3} wrap="wrap">
                      <VStack gap={1.5} width="100%" style={{flex: '1 1 320px'}}>
                        <div className="os-chip-row">
                          <Badge
                            label={`${isHigh ? '🔥' : '🗂️'} ${effectiveScore}점${deltaLbl}`}
                            variant={isHigh ? 'success' : 'neutral'}
                          />
                          <Badge
                            label={
                              stageFit === 'now_2nd'
                                ? '🎯 2학년 도전'
                                : stageFit === 'future_jd'
                                  ? '🔭 미래 JD'
                                  : '🏫 교내 필독'
                            }
                            variant={
                              stageFit === 'now_2nd'
                                ? 'success'
                                : stageFit === 'future_jd'
                                  ? 'purple'
                                  : 'error'
                            }
                          />
                          <Badge label={meta.badge} variant="neutral" />
                          {act._isOrphanSnapshot && <Badge label="📦 스냅샷" variant="warning" />}
                          <Badge label={act.source} variant="neutral" />
                          <Badge label={act.deadline} variant="warning" />
                          {jobMatch && jobMatch.readiness.total > 0 && (
                            <Badge
                              label={`📚 ${jobMatch.job.category} ${jobMatch.readiness.earned.length}/${jobMatch.readiness.total}`}
                              variant="neutral"
                            />
                          )}
                          {starMatches.length > 0 && (
                            <Badge label={`✍️ STAR ${starMatches.length}건`} variant="purple" />
                          )}
                          {st && <Badge label={`📌 ${st}`} variant="purple" />}
                        </div>

                        <Heading level={4}>{act.title}</Heading>
                        <Text type="body" size="sm">
                          {act.summary}
                        </Text>
                        {act.match_reason && (
                          <Text type="supporting" color="secondary" size="sm">
                            💡 {act.match_reason}
                          </Text>
                        )}
                        {usePersonalFit && fit.fitReasons.length > 0 && (
                          <Text type="supporting" color="accent" size="sm" weight="bold">
                            ✨ 맞춤 가점: {fit.fitReasons.join(' · ')}
                          </Text>
                        )}
                        {(tr?.memo || tr?.appliedDate || tr?.deadlineDate) && (
                          <Text type="supporting" color="secondary" size="sm">
                            {tr.appliedDate ? `지원일: ${tr.appliedDate} · ` : ''}
                            {tr.deadlineDate ? `마감: ${tr.deadlineDate} · ` : ''}
                            {tr.memo ? `📝 ${tr.memo}` : ''}
                          </Text>
                        )}
                      </VStack>

                      <VStack gap={1.5} style={{minWidth: '170px'}}>
                        <Selector
                          label="지원 상태 선택"
                          isLabelHidden
                          size="sm"
                          value={st}
                          onChange={(val) => handleQuickStatus(act, val ?? '')}
                          options={[
                            {value: '', label: '☆ 상태 미지정'},
                            ...TRACK_STATUSES.map((opt) => ({value: opt, label: opt})),
                          ]}
                        />
                        <HStack gap={1.5} wrap="wrap">
                          <Button
                            label="📝 메모"
                            size="sm"
                            onClick={() => setTrackModalState({open: true, actId: act.id})}
                          />
                          {linkHref && (
                            <Button
                              label={meta.btn}
                              size="sm"
                              href={linkHref}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          )}
                        </HStack>
                        <HStack gap={1.5} wrap="wrap">
                          <Button
                            label={is2ndFutureJd ? '🔭 JD역산' : '🤖 AI분석'}
                            size="sm"
                            variant={is2ndFutureJd ? 'primary' : 'secondary'}
                            onClick={() =>
                              launchAiFromActivity(
                                {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                                'jd',
                              )
                            }
                          />
                          {sType === 'news' && (
                            <Button
                              label="💡 2학년해설"
                              size="sm"
                              onClick={() =>
                                launchAiFromActivity(
                                  {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                                  'explain',
                                )
                              }
                            />
                          )}
                          {actionable && profile.grade !== '2' && sType !== 'news' && (
                            <Button
                              label="🎯 면접"
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                launchAiFromActivity(
                                  {act, jobMatch, stars: starMatches, trackerEntry: tr || null},
                                  'interview',
                                )
                              }
                            />
                          )}
                        </HStack>
                      </VStack>
                    </HStack>
                  </Card>
                );
              })}
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
