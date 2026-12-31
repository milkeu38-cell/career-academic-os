import {useEffect, useMemo, useState} from 'react';
import {Icon} from '../../../components/ui/Icon';
import {
  EmptyState,
  PopoverMenu,
  SegmentedControl,
  StatusDot,
} from '../../../components/ui/Primitives';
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
import type {
  Course,
  SyllabusAnalysisEntry,
  SyllabusCourseCategory,
} from '../../../types/domain';
import {useScrollToHighlightedEntity} from '../../../utils/useEntityHighlight';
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
  const [showImportWorkbench, setShowImportWorkbench] = useState<boolean>(
    () => syllabusAnalyses.length === 0,
  );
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

  const handleTargetSemesterChange = (nextSem: string) => {
    if (!nextSem) return;
    setTargetSemester(nextSem);
    if (syllabusAnalyses.length > 0) {
      const updated = syllabusAnalyses.map((e) => recalculateEntryWithTargetSemester(e, nextSem));
      saveSyllabusAnalyses(updated);
      showNotice(`목표 수강 학기를 ${nextSem}로 변경해 참고본 상태를 재계산했습니다.`, 'info');
    }
  };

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
      showNotice(`저장 완료: 신규 ${addedCount}건 · 기존 갱신 ${updatedCount}건`, 'success');
    }
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
      {/* Top Action Strip */}
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap'}} className="os-no-print">
        <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}}>
          <span className="os-panel-title">
            <Icon name="fileText" size={14} />
            강의계획서 · 교수분석
          </span>
          <span className="os-meta-line os-num">총 {syllabusAnalyses.length}개 분반</span>
          <PopoverMenu
            ariaLabel="강의계획서 참고본 안내"
            align="start"
            width={280}
            trigger={({toggle, isOpen, triggerId, menuId}) => (
              <button
                id={triggerId}
                type="button"
                className="os-btn is-xs is-ghost is-icon"
                aria-expanded={isOpen}
                aria-controls={menuId}
                aria-label="강의계획서 갱신 규칙"
                onClick={toggle}
              >
                <Icon name="helpCircle" size={13} />
              </button>
            )}
          >
            <div style={{padding: '8px 10px', fontSize: '0.76rem', color: 'var(--os-ink-secondary)', display: 'flex', flexDirection: 'column', gap: '4px'}}>
              <strong style={{color: 'var(--os-ink-primary)'}}>PDF 팩트 · AI · 후기 3계층 분리</strong>
              <span>• 직전 학기 참고본을 먼저 올려도 교수님별 스타일·교재·선행학습 정리에 유효합니다.</span>
              <span>• 추후 최신 PDF를 재업로드하면 메모·후기·체크 상태는 자동 보존됩니다.</span>
            </div>
          </PopoverMenu>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap'}}>
          <select
            className="os-select-xs os-num"
            aria-label="목표 학기 선택"
            value={targetSemester}
            onChange={(e) => handleTargetSemesterChange(e.target.value)}
          >
            {TARGET_SEMESTER_OPTIONS.map((sem) => (
              <option key={sem} value={sem}>
                목표 {sem}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`os-btn is-xs${showImportWorkbench ? ' is-active' : ' is-primary'}`}
            onClick={() => setShowImportWorkbench((v) => !v)}
          >
            <Icon name="upload" size={12} />
            <span>{showImportWorkbench ? '가져오기 닫기' : 'PDF / Pro 가져오기'}</span>
          </button>
          <button
            type="button"
            className="os-btn is-xs"
            onClick={() => {
              setEditingEntry(null);
              setManualModalOpen(true);
            }}
          >
            <Icon name="plus" size={12} />
            <span>수동 추가</span>
          </button>
        </div>
      </div>

      {/* Collapsible Import Workbench */}
      {showImportWorkbench && (
        <div className="os-panel os-no-print">
          <div className="os-panel-head">
            <SegmentedControl
              ariaLabel="강의계획서 분석 모드"
              size="sm"
              value={importMode}
              onChange={(v) => setImportMode(v as ImportMode)}
              options={[
                {value: 'pro', label: 'Gemini Pro 정밀 가져오기 (권장)', icon: 'sparkles'},
                {value: 'api', label: 'PDF 직접 업로드 (API)', icon: 'upload'},
              ]}
            />
          </div>
          <div className="os-panel-pad">
            {importMode === 'pro' ? (
              <SyllabusProImportPanel
                targetSemester={targetSemester}
                onImported={() => setShowImportWorkbench(false)}
              />
            ) : (
              <SyllabusApiBatchPanel
                targetSemester={targetSemester}
                onSwitchToPro={() => setImportMode('pro')}
                onImported={() => setShowImportWorkbench(false)}
              />
            )}
          </div>
        </div>
      )}

      {/* Search & Filter Strip */}
      <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap'}} className="os-no-print">
        <div className="os-search-box" style={{flex: '1 1 220px'}}>
          <Icon name="search" size={14} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="과목명 · 학수번호 · 교수명 · 교재 · 툴 검색"
            aria-label="강의계획서 검색"
          />
          {searchQuery && (
            <button
              type="button"
              className="os-palette-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="검색어 지우기"
            >
              <Icon name="x" size={13} />
            </button>
          )}
        </div>

        <div className="os-filter-strip">
          {(
            [
              ['all', `전체 (${syllabusAnalyses.length})`],
              ['major', '전공 · 기초'],
              ['other', '교양 · 기타'],
              ['top', '1순위 픽'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`os-filter-pill${categoryFilter === id ? ' is-active' : ''}`}
              onClick={() => setCategoryFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          className="os-select-xs"
          aria-label="정렬 기준"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
        >
          <option value="fit">적합도순</option>
          <option value="name">과목명순</option>
          <option value="recent">최근 수정순</option>
        </select>
      </div>

      {/* Course Groups */}
      {groups.length === 0 ? (
        <EmptyState
          icon="fileText"
          title={
            syllabusAnalyses.length === 0
              ? '아직 분석된 강의계획서가 없습니다'
              : '조건과 일치하는 과목이 없습니다'
          }
          description={
            syllabusAnalyses.length === 0
              ? 'Gemini Pro 일괄 가져오기, PDF 배치 업로드, 또는 수동 추가로 교수님별 비교표를 구성하세요.'
              : '검색어를 지우거나 전체 필터를 선택해 보세요.'
          }
          action={
            syllabusAnalyses.length === 0
              ? {
                  label: '가져오기 열기',
                  icon: 'upload',
                  onClick: () => setShowImportWorkbench(true),
                }
              : undefined
          }
        />
      ) : (
        <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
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

            const metaSummary = [
              group.courseCode,
              `교수 ${group.entries.length}명`,
              mc ? mc.sem : group.courseCategory,
              mc && mc.abeekCat !== 'none'
                ? `ABEEK ${mc.abeekCat === 'msc' ? 'MSC' : mc.abeekCat === 'ge' ? '전문교양' : '공학주제'}`
                : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={group.groupKey}
                data-entity-id={selectedEntry.id}
                className={`os-panel${isGroupHighlighted ? ' os-focus-highlight' : ''}`}
              >
                <div className="os-panel-head">
                  <div style={{display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0}}>
                    <StatusDot tone={group.hasPriorityOne ? 'success' : 'accent'} size={6} />
                    <span className="os-panel-title">{group.courseName}</span>
                    <span className="os-meta-line os-num">{metaSummary}</span>
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost os-no-print"
                      onClick={() => {
                        if (linkingGroupKey === group.groupKey) {
                          setLinkingGroupKey(null);
                        } else {
                          setLinkingGroupKey(group.groupKey);
                          setLinkCourseId(group.matchedCourse?.id || '');
                          setLinkCategory(group.courseCategory);
                        }
                      }}
                    >
                      <Icon name="link" size={11} />
                      <span>과목 연동</span>
                    </button>
                  </div>

                  <SegmentedControl
                    ariaLabel={`${group.courseName} 보기 전환`}
                    size="sm"
                    value={viewMode}
                    onChange={(v) =>
                      setGroupViews((prev) => ({
                        ...prev,
                        [group.groupKey]: v as GroupViewMode,
                      }))
                    }
                    options={[
                      {value: 'matrix', label: '가로 비교', icon: 'table'},
                      {value: 'detail', label: '상세 · 선행학습', icon: 'fileText'},
                    ]}
                  />
                </div>

                {linkingGroupKey === group.groupKey && (
                  <div
                    style={{
                      padding: '10px 14px',
                      background: 'var(--os-bg-elevated)',
                      borderBottom: '1px solid var(--os-border-hairline)',
                      display: 'flex',
                      gap: '8px',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <select
                      className="os-select-sm"
                      style={{flex: '2 1 220px'}}
                      aria-label="98과목 연결 선택"
                      value={linkCourseId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setLinkCourseId(id);
                        if (id) setLinkCategory('전공/기초');
                      }}
                    >
                      <option value="">연결 해제 (교양/기타)</option>
                      {COURSES_25.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code ? `[${c.code}] ` : ''}
                          {c.name.split(' [')[0]} ({c.sem})
                        </option>
                      ))}
                    </select>
                    <select
                      className="os-select-sm"
                      aria-label="분류 그룹"
                      value={linkCategory}
                      onChange={(e) => setLinkCategory(e.target.value as SyllabusCourseCategory)}
                    >
                      <option value="전공/기초">전공/기초</option>
                      <option value="교양/기타">교양/기타</option>
                    </select>
                    <button
                      type="button"
                      className="os-btn is-xs is-primary"
                      onClick={() => handleSaveGroupLink(group)}
                    >
                      적용
                    </button>
                    <button
                      type="button"
                      className="os-btn is-xs is-ghost"
                      onClick={() => setLinkingGroupKey(null)}
                    >
                      취소
                    </button>
                  </div>
                )}

                <div className="os-panel-pad">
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
                </div>
              </div>
            );
          })}
        </div>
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

      <LabQuickInfoModal labId={quickLabId} onClose={() => setQuickLabId(null)} />
    </div>
  );
}
