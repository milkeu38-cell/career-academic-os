import {useEffect, useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {
  DEFAULT_TARGET_SEMESTER,
  TARGET_SEMESTER_OPTIONS,
  getCourseGroupKey,
  recalculateEntryWithTargetSemester,
} from '../../../core/syllabusEngine';
import {COURSES_25} from '../../../data/curriculum_25';
import {
  useAcademicActions,
  useAcademicState,
  useUiActions,
  useUiState,
} from '../../../state/CareerOsContext';
import {useScrollToHighlightedEntity} from '../../../utils/useEntityHighlight';
import type {
  Course,
  SyllabusAnalysisEntry,
  SyllabusCourseCategory,
} from '../../../types/domain';
import {LabQuickInfoModal} from './LabQuickInfoModal';
import {SyllabusApiBatchPanel} from './SyllabusApiBatchPanel';
import {SyllabusCompareMatrix} from './SyllabusCompareMatrix';
import {SyllabusDetailCard} from './SyllabusDetailCard';
import {SyllabusManualModal} from './SyllabusManualModal';
import {SyllabusProImportPanel} from './SyllabusProImportPanel';

type ImportMode = 'pro' | 'api';
type CategoryFilter = 'all' | 'major' | 'other' | 'top';
type SortMode = 'fit' | 'name' | 'recent';
type GroupViewMode = 'matrix' | 'detail';

interface CourseGroup {
  groupKey: string;
  courseName: string;
  courseCode: string;
  matchedCourse: Course | null;
  courseCategory: SyllabusCourseCategory;
  entries: SyllabusAnalysisEntry[];
  bestFitScore: number;
  latestUpdatedAt: string;
  hasPriorityOne: boolean;
}

export function SyllabusAnalyzerPanel() {
  const {syllabusAnalyses} = useAcademicState();
  const {saveSyllabusAnalyses, upsertSyllabusEntries, deleteSyllabusEntry} = useAcademicActions();
  const {syllabusFocusTarget, highlightedEntity} = useUiState();
  const {setSyllabusFocusTarget, showNotice} = useUiActions();
  useScrollToHighlightedEntity(highlightedEntity);

  const [targetSemester, setTargetSemester] = useState<string>(DEFAULT_TARGET_SEMESTER);
  const [importMode, setImportMode] = useState<ImportMode>('pro');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('fit');

  const [groupViews, setGroupViews] = useState<Record<string, GroupViewMode>>({});
  const [selectedEntryByGroup, setSelectedEntryByGroup] = useState<Record<string, string>>({});
  const [linkingGroupKey, setLinkingGroupKey] = useState<string | null>(null);
  const [linkCourseId, setLinkCourseId] = useState<string>('');
  const [linkCategory, setLinkCategory] = useState<SyllabusCourseCategory>('전공/기초');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SyllabusAnalysisEntry | null>(null);
  const [quickLabId, setQuickLabId] = useState<string | null>(null);

  const courseById = useMemo(
    () => Object.fromEntries(COURSES_25.map((c) => [c.id, c])),
    [],
  );

  const courseLinkOptions = useMemo(
    () => [
      {value: '', label: '연결 해제 (교양/기타)'},
      ...COURSES_25.map((c) => ({
        value: c.id,
        label: `${c.code ? `[${c.code}] ` : ''}${c.name.split(' [')[0]} (${c.sem})`,
      })),
    ],
    [],
  );

  // Sync target semester flag across stored entries when changed
  const handleTargetSemesterChange = (nextSem: string | null) => {
    if (!nextSem) return;
    setTargetSemester(nextSem);
    if (syllabusAnalyses.length > 0) {
      const updated = syllabusAnalyses.map((e) => recalculateEntryWithTargetSemester(e, nextSem));
      saveSyllabusAnalyses(updated);
      showNotice(`목표 수강 학기를 ${nextSem}로 변경해 참고본 배지를 재계산했습니다.`, 'info');
    }
  };

  // Focus handoff from Tab 3 Timetable Simulator
  useEffect(() => {
    if (!syllabusFocusTarget) return;
    const {courseGroupKey, entryId} = syllabusFocusTarget;
    if (entryId) {
      const found = syllabusAnalyses.find((e) => e.id === entryId);
      if (found) {
        const gKey = getCourseGroupKey(found);
        setCategoryFilter('all');
        setSearchQuery('');
        setGroupViews((prev) => ({...prev, [gKey]: 'detail'}));
        setSelectedEntryByGroup((prev) => ({...prev, [gKey]: found.id}));
      }
    } else if (courseGroupKey) {
      setCategoryFilter('all');
      setSearchQuery('');
      setGroupViews((prev) => ({...prev, [courseGroupKey]: 'detail'}));
    }
    setSyllabusFocusTarget(null);
  }, [syllabusFocusTarget, syllabusAnalyses, setSyllabusFocusTarget]);

  const groups = useMemo<CourseGroup[]>(() => {
    const map = new Map<string, SyllabusAnalysisEntry[]>();
    syllabusAnalyses.forEach((entry) => {
      const key = getCourseGroupKey(entry);
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    });

    const kw = searchQuery.trim().toLowerCase();
    const list: CourseGroup[] = [];

    map.forEach((entries, groupKey) => {
      const sortedEntries = [...entries].sort((a, b) => {
        if (a.userMeta.priority === '1순위' && b.userMeta.priority !== '1순위') return -1;
        if (b.userMeta.priority === '1순위' && a.userMeta.priority !== '1순위') return 1;
        return b.profileFit.fitScore - a.profileFit.fitScore;
      });
      const lead = sortedEntries[0];
      const matchedCourse = lead.matchedCourseId ? courseById[lead.matchedCourseId] ?? null : null;
      const category: SyllabusCourseCategory = lead.courseCategory;
      const hasPriorityOne = sortedEntries.some((e) => e.userMeta.priority === '1순위');

      if (categoryFilter === 'major' && category !== '전공/기초') return;
      if (categoryFilter === 'other' && category !== '교양/기타') return;
      if (categoryFilter === 'top' && !hasPriorityOne) return;

      if (kw) {
        const hay = sortedEntries
          .map(
            (e) =>
              `${e.courseName} ${e.courseCode} ${e.professorName} ${e.facts.textbooks.join(' ')} ${e.facts.toolsAndLanguages.join(' ')} ${e.aiInsights.strategySummary} ${e.userMeta.personalMemo}`,
          )
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return;
      }

      list.push({
        groupKey,
        courseName: matchedCourse ? matchedCourse.name.split(' [')[0] : lead.courseName,
        courseCode: lead.courseCode || matchedCourse?.code || '',
        matchedCourse,
        courseCategory: category,
        entries: sortedEntries,
        bestFitScore: Math.max(...sortedEntries.map((e) => e.profileFit.fitScore)),
        latestUpdatedAt: sortedEntries.reduce(
          (acc, e) => (e.updatedAt > acc ? e.updatedAt : acc),
          '',
        ),
        hasPriorityOne,
      });
    });

    list.sort((a, b) => {
      if (sortMode === 'name') return a.courseName.localeCompare(b.courseName, 'ko');
      if (sortMode === 'recent') return b.latestUpdatedAt.localeCompare(a.latestUpdatedAt);
      return b.bestFitScore - a.bestFitScore;
    });

    return list;
  }, [syllabusAnalyses, courseById, searchQuery, categoryFilter, sortMode]);

  const handleSaveGroupLink = (group: CourseGroup) => {
    const targetCourse = linkCourseId ? courseById[linkCourseId] ?? null : null;
    const nextCategory: SyllabusCourseCategory = targetCourse ? '전공/기초' : linkCategory;
    const ids = new Set(group.entries.map((e) => e.id));
    const nextAll = syllabusAnalyses.map((entry) => {
      if (!ids.has(entry.id)) return entry;
      return {
        ...entry,
        matchedCourseId: targetCourse ? targetCourse.id : null,
        courseCategory: nextCategory,
        courseCode: entry.courseCode || targetCourse?.code || '',
        updatedAt: new Date().toISOString(),
      };
    });
    saveSyllabusAnalyses(nextAll);
    setLinkingGroupKey(null);
    showNotice(
      targetCourse
        ? `그룹을 '${targetCourse.name.split(' [')[0]}' 과목과 연동했습니다.`
        : `그룹 분류를 '${nextCategory}'로 변경했습니다.`,
      'success',
    );
  };

  const handleManualSave = (entry: SyllabusAnalysisEntry, isEdit: boolean) => {
    if (isEdit) {
      const next = syllabusAnalyses.map((e) => (e.id === entry.id ? entry : e));
      saveSyllabusAnalyses(next);
      showNotice('강의계획서·분반 정보를 수정했습니다.', 'success');
    } else {
      const {addedCount, updatedCount} = upsertSyllabusEntries([entry]);
      showNotice(
        `저장 완료: 신규 ${addedCount}건 · 기존 갱신 ${updatedCount}건`,
        'success',
      );
    }
  };

  return (
    <VStack gap={4}>
      {/* Top Action & Analysis Workbench */}
      <Card padding={5} elevation="low">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0.5}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Heading level={2}>📑 강의계획서 · 교수분석</Heading>
                <Badge label={`총 ${syllabusAnalyses.length}개 분반`} variant="purple" />
              </HStack>
              <Text type="supporting" color="secondary" size="sm">
                새 학기 강의계획서 오픈 전 1~2년 전 계획서를 올려도 교수님별 스타일·교재·선행학습 정리에 유효하며, 추후 최신 PDF 업로드 시 메모·체크리스트를 유지한 채 갱신됩니다.
              </Text>
            </VStack>

            <HStack gap={2} vAlign="center" wrap="wrap">
              <Selector
                label="목표 학기"
                isLabelHidden
                size="sm"
                width={126}
                value={targetSemester}
                onChange={handleTargetSemesterChange}
                options={TARGET_SEMESTER_OPTIONS.map((sem) => ({
                  value: sem,
                  label: `목표 ${sem}`,
                }))}
              />
              <Button
                label="+ 수동 추가"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingEntry(null);
                  setManualModalOpen(true);
                }}
              />
            </HStack>
          </HStack>

          <div className="os-seg-scroll">
            <SegmentedControl
              label="강의계획서 분석 모드"
              size="sm"
              value={importMode}
              onChange={(v) => setImportMode(v as ImportMode)}
            >
              <SegmentedControlItem value="pro" label="✨ Gemini Pro 정밀 가져오기 [권장]" />
              <SegmentedControlItem value="api" label="📄 PDF 직접 업로드 (API)" />
            </SegmentedControl>
          </div>

          {importMode === 'pro' ? (
            <SyllabusProImportPanel targetSemester={targetSemester} />
          ) : (
            <SyllabusApiBatchPanel
              targetSemester={targetSemester}
              onSwitchToPro={() => setImportMode('pro')}
            />
          )}
        </VStack>
      </Card>

      {/* Filter & Sort Controls */}
      <Card padding={4} elevation="low">
        <VStack gap={3}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <div style={{flex: 1, minWidth: '210px'}}>
              <TextInput
                label="과목·교수 검색"
                isLabelHidden
                size="sm"
                startIcon="search"
                hasClear
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="과목명 · 학수번호 · 교수명 · 교재 · 툴 키워드 검색"
              />
            </div>
            <Selector
              label="정렬 기준"
              isLabelHidden
              size="sm"
              width={132}
              value={sortMode}
              onChange={(v) => v && setSortMode(v as SortMode)}
              options={[
                {value: 'fit', label: '적합도순'},
                {value: 'name', label: '과목명순'},
                {value: 'recent', label: '최근 수정순'},
              ]}
            />
          </HStack>

          <div className="os-chip-row">
            {(
              [
                ['all', `전체 (${syllabusAnalyses.length})`],
                ['major', '전공 · 기초'],
                ['other', '교양 · 기타'],
                ['top', '1순위 픽'],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                label={label}
                size="sm"
                variant={categoryFilter === id ? 'primary' : 'secondary'}
                onClick={() => setCategoryFilter(id)}
              />
            ))}
          </div>
        </VStack>
      </Card>

      {/* Course-Grouped Analysis Board */}
      {groups.length === 0 ? (
        <Card padding={5} variant="muted">
          <Banner
            status="info"
            title={
              syllabusAnalyses.length === 0
                ? '아직 분석된 강의계획서가 없습니다.'
                : '검색·필터 조건에 맞는 과목이 없습니다.'
            }
          >
            <Text type="supporting" size="sm">
              {syllabusAnalyses.length === 0
                ? '상단의 [Gemini Pro 정밀 가져오기]로 프롬프트를 복사해 PDF 1~10개를 한 번에 분석하거나, [PDF 직접 업로드 (API)] · [+ 수동 추가]로 시작해 보세요.'
                : '검색어를 지우거나 필터를 [전체]로 변경해 보세요.'}
            </Text>
          </Banner>
        </Card>
      ) : (
        <VStack gap={4}>
          {groups.map((group) => {
            const viewMode: GroupViewMode =
              groupViews[group.groupKey] || (group.entries.length > 1 ? 'matrix' : 'detail');
            const activeEntryId = selectedEntryByGroup[group.groupKey];
            const selectedEntry =
              group.entries.find((e) => e.id === activeEntryId) || group.entries[0];
            const mc = group.matchedCourse;
            const isGroupHighlighted = group.entries.some(
              (e) => highlightedEntity?.entityId === e.id,
            );

            return (
              <div
                key={group.groupKey}
                data-entity-id={selectedEntry.id}
                className={isGroupHighlighted ? 'os-focus-highlight' : undefined}
              >
                <Card padding={4} elevation="low">
                <VStack gap={3}>
                  {/* Group Header */}
                  <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                    <VStack gap={1}>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Heading level={3}>{group.courseName}</Heading>
                        {group.courseCode && (
                          <Badge label={group.courseCode} variant="neutral" />
                        )}
                        <Badge
                          label={`교수님 ${group.entries.length}명`}
                          variant="info"
                        />
                        {group.hasPriorityOne && (
                          <Badge label="★ 1순위 포함" variant="success" />
                        )}
                      </HStack>

                      <div className="os-chip-row">
                        {mc ? (
                          <>
                            <Badge label={mc.sem} variant="purple" />
                            <Badge
                              label={
                                mc.academicType === 'majorReq'
                                  ? '전필'
                                  : mc.academicType === 'majorElec'
                                    ? '전선'
                                    : mc.academicType === 'majorBasic'
                                      ? '전공기초'
                                      : mc.academicType === 'balance'
                                        ? '균형교양'
                                        : mc.academicType === 'common'
                                          ? '공통필수'
                                          : '기초'
                              }
                              variant="info"
                            />
                            {mc.abeekCat !== 'none' && (
                              <Badge
                                label={`ABEEK ${mc.abeekCat === 'msc' ? 'MSC' : mc.abeekCat === 'ge' ? '전문교양' : '공학주제'}`}
                                variant="teal"
                              />
                            )}
                            {mc.prereqIds.length > 0 && (
                              <Badge
                                label={`선이수 ${mc.prereqIds.length}과목`}
                                variant="warning"
                              />
                            )}
                          </>
                        ) : (
                          <Badge label={group.courseCategory} variant="neutral" />
                        )}
                        <Button
                          label="🔗 과목 매칭/분류"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (linkingGroupKey === group.groupKey) {
                              setLinkingGroupKey(null);
                            } else {
                              setLinkingGroupKey(group.groupKey);
                              setLinkCourseId(group.matchedCourse?.id || '');
                              setLinkCategory(group.courseCategory);
                            }
                          }}
                        />
                      </div>
                    </VStack>

                    <SegmentedControl
                      label={`${group.courseName} 보기 전환`}
                      size="sm"
                      value={viewMode}
                      onChange={(v) =>
                        setGroupViews((prev) => ({
                          ...prev,
                          [group.groupKey]: v as GroupViewMode,
                        }))
                      }
                    >
                      <SegmentedControlItem value="matrix" label="📊 교수님 가로 비교" />
                      <SegmentedControlItem value="detail" label="🔍 상세 · 선행학습" />
                    </SegmentedControl>
                  </HStack>

                  {/* Optional Manual Catalog Linker */}
                  {linkingGroupKey === group.groupKey && (
                    <Card padding={3} variant="muted">
                      <HStack gap={2} vAlign="end" wrap="wrap">
                        <div style={{flex: 2, minWidth: '220px'}}>
                          <Selector
                            label="COURSES_25 (98과목) 수동 연결"
                            size="sm"
                            hasSearch
                            value={linkCourseId}
                            onChange={(val) => {
                              const id = val ?? '';
                              setLinkCourseId(id);
                              if (id) setLinkCategory('전공/기초');
                            }}
                            options={courseLinkOptions}
                          />
                        </div>
                        <div style={{flex: 1, minWidth: '140px'}}>
                          <Selector
                            label="분류 그룹"
                            size="sm"
                            value={linkCategory}
                            onChange={(val) => val && setLinkCategory(val as SyllabusCourseCategory)}
                            options={[
                              {value: '전공/기초', label: '전공/기초'},
                              {value: '교양/기타', label: '교양/기타'},
                            ]}
                          />
                        </div>
                        <Button
                          label="적용"
                          size="sm"
                          variant="primary"
                          onClick={() => handleSaveGroupLink(group)}
                        />
                        <Button
                          label="취소"
                          size="sm"
                          variant="ghost"
                          onClick={() => setLinkingGroupKey(null)}
                        />
                      </HStack>
                    </Card>
                  )}

                  {viewMode === 'matrix' ? (
                    <SyllabusCompareMatrix
                      entries={group.entries}
                      onOpenLab={(labId) => setQuickLabId(labId)}
                      onSelectDetail={(entryId) => {
                        setSelectedEntryByGroup((prev) => ({
                          ...prev,
                          [group.groupKey]: entryId,
                        }));
                        setGroupViews((prev) => ({
                          ...prev,
                          [group.groupKey]: 'detail',
                        }));
                      }}
                    />
                  ) : (
                    <SyllabusDetailCard
                      entries={group.entries}
                      selectedEntry={selectedEntry}
                      onSelectEntry={(entryId) =>
                        setSelectedEntryByGroup((prev) => ({
                          ...prev,
                          [group.groupKey]: entryId,
                        }))
                      }
                      onEdit={(entry) => {
                        setEditingEntry(entry);
                        setManualModalOpen(true);
                      }}
                      onDelete={(entryId) => {
                        deleteSyllabusEntry(entryId);
                        showNotice('강의계획서 분석 항목을 삭제했습니다.', 'info');
                      }}
                      onOpenLab={(labId) => setQuickLabId(labId)}
                    />
                  )}
                </VStack>
                </Card>
              </div>
            );
          })}
        </VStack>
      )}

      <SyllabusManualModal
        isOpen={manualModalOpen}
        targetSemester={targetSemester}
        editingEntry={editingEntry}
        onClose={() => {
          setManualModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleManualSave}
      />

      <LabQuickInfoModal
        labId={quickLabId}
        onClose={() => setQuickLabId(null)}
      />
    </VStack>
  );
}
