import React, {startTransition, useDeferredValue, useEffect, useMemo, useState} from 'react';
import {Icon} from '../../components/ui/Icon';
import {
  EmptyState,
  SegmentedControl,
  StatusDot,
  type StatusDotTone,
} from '../../components/ui/Primitives';
import {
  ALL_SEMESTERS,
  GRADE_OPTIONS,
  getEffectiveSem,
  isGradeEarned,
} from '../../core/academicEngine';
import {getCourseGroupKey} from '../../core/syllabusEngine';
import {stripUiEmojis} from '../../core/utils';
import {getCourseMathLoad, getCourseOpenTerm} from '../../data/curriculum_25';
import type {
  AcademicCourseType,
  AcademicStats,
  Course,
  MathLevel,
  SimConfig,
  SyllabusAnalysisEntry,
} from '../../types/domain';
import {
  COURSE_CATEGORY_SHORT_LABELS,
  COURSE_SORT_OPTIONS,
  DEFAULT_COURSE_FILTER_STATE,
  computeCourseSummary,
  filterCourses,
  formatAbeekLabel,
  formatCompactSem,
  getAbeekVisualKind,
  getGradeVisualTier,
  groupCourses,
  hasActiveCourseFilters,
  mapLegacyCourseFilter,
  sortCourses,
  type CourseAbeekFilter,
  type CourseCategoryFilter,
  type CourseFilterState,
  type CourseGroupMode,
  type CourseMathFilter,
  type CourseSortDirection,
  type CourseSortKey,
  type CourseStatusQuickFilter,
  type CourseYearFilter,
} from '../../utils/courseWorkbench';

export interface CourseWorkbenchPanelProps {
  allCourses: Course[];
  grades: Record<string, string>;
  simConfig: SimConfig;
  academicStats: AcademicStats;
  topSyllabusByCourseId: Map<string, SyllabusAnalysisEntry>;
  courseSearch: string;
  setCourseSearch: (value: string) => void;
  courseFilter: string;
  setCourseFilter: (value: string) => void;
  highlightedCourseId?: string;
  onSelectCourse: (courseId: string) => void;
  onSetCourseGrade: (courseId: string, grade: string) => void;
  onAddCustomCourse: (payload: {
    sem: string;
    academicType: AcademicCourseType;
    abeekCat: 'ge' | 'msc' | 'major' | 'none';
    cat: string;
    name: string;
    credits: number;
  }) => void;
  onOpenSyllabus: (courseGroupKey?: string, entryId?: string) => void;
  showNotice: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const CLEAN_GRADE_OPTIONS = GRADE_OPTIONS.map((o) => ({
  val: o.val,
  label: stripUiEmojis(o.label).trim(),
}));

export function CourseWorkbenchPanel({
  allCourses,
  grades,
  simConfig,
  academicStats,
  topSyllabusByCourseId,
  courseSearch,
  setCourseSearch,
  courseFilter,
  setCourseFilter,
  highlightedCourseId,
  onSelectCourse,
  onSetCourseGrade,
  onAddCustomCourse,
  onOpenSyllabus,
  showNotice,
}: CourseWorkbenchPanelProps) {
  const [groupMode, setGroupMode] = useState<CourseGroupMode>('semester');
  const [sortKey, setSortKey] = useState<CourseSortKey>('semester_asc');
  const [sortDir, setSortDir] = useState<CourseSortDirection>('asc');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [filterState, setFilterState] = useState<CourseFilterState>(() => ({
    ...DEFAULT_COURSE_FILTER_STATE,
    ...mapLegacyCourseFilter(courseFilter),
    query: courseSearch,
  }));

  // Custom course adder state
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [ccSem, setCcSem] = useState('2학년 1학기');
  const [ccType, setCcType] = useState<AcademicCourseType>('freeElec');
  const [ccName, setCcName] = useState('');
  const [ccCredits, setCcCredits] = useState(3);

  const deferredSearch = useDeferredValue(courseSearch);

  // Sync external deep-link courseFilter into workbench filterState
  useEffect(() => {
    if (courseFilter && courseFilter !== 'all') {
      const mapped = mapLegacyCourseFilter(courseFilter);
      setFilterState((prev) => ({
        ...DEFAULT_COURSE_FILTER_STATE,
        query: prev.query,
        ...mapped,
      }));
    }
  }, [courseFilter]);

  // Reset filters & expand all groups when deep-linking directly to a course entity
  useEffect(() => {
    if (highlightedCourseId) {
      setFilterState({...DEFAULT_COURSE_FILTER_STATE});
      setCollapsedGroups({});
      if (courseFilter !== 'all') setCourseFilter('all');
    }
  }, [highlightedCourseId, courseFilter, setCourseFilter]);

  const effectiveFilter = useMemo<CourseFilterState>(
    () => ({...filterState, query: deferredSearch}),
    [filterState, deferredSearch],
  );

  const professorNameByCourseId = useMemo(() => {
    const map = new Map<string, string>();
    topSyllabusByCourseId.forEach((entry, courseId) => {
      map.set(courseId, entry.professorName);
    });
    return map;
  }, [topSyllabusByCourseId]);

  // Global summary across all courses (always accurate for 1-click quick filter bar)
  const summary = useMemo(
    () => computeCourseSummary(allCourses, grades),
    [allCourses, grades],
  );

  const filteredAndSorted = useMemo(() => {
    const filtered = filterCourses(
      allCourses,
      grades,
      simConfig,
      effectiveFilter,
      professorNameByCourseId,
    );
    return sortCourses(filtered, grades, simConfig, sortKey, sortDir);
  }, [allCourses, grades, simConfig, effectiveFilter, professorNameByCourseId, sortKey, sortDir]);

  const groups = useMemo(
    () => groupCourses(filteredAndSorted, grades, simConfig, groupMode, academicStats),
    [filteredAndSorted, grades, simConfig, groupMode, academicStats],
  );

  const isFiltered = hasActiveCourseFilters({...filterState, query: courseSearch});

  const resetAllFilters = () => {
    setFilterState({...DEFAULT_COURSE_FILTER_STATE});
    setCourseSearch('');
    if (courseFilter !== 'all') setCourseFilter('all');
  };

  const toggleStatusFilter = (next: CourseStatusQuickFilter) => {
    startTransition(() => {
      setFilterState((prev) => ({
        ...prev,
        legacyPreset: undefined,
        status: prev.status === next && next !== 'all' ? 'all' : next,
      }));
      if (courseFilter !== 'all') setCourseFilter('all');
    });
  };

  const handleSortDropdownChange = (nextKey: CourseSortKey) => {
    setSortKey(nextKey);
    setSortDir('asc');
  };

  const handleHeaderSort = (col: 'name' | 'sem' | 'category' | 'credits' | 'grade') => {
    if (col === 'grade') {
      setSortKey((prev) => (prev === 'grade_desc' ? 'grade_asc' : 'grade_desc'));
      setSortDir('asc');
      return;
    }
    const keyMap: Record<'name' | 'sem' | 'category' | 'credits', CourseSortKey> = {
      name: 'name_asc',
      sem: 'semester_asc',
      category: 'category',
      credits: 'credits_desc',
    };
    const targetKey = keyMap[col];
    if (sortKey === targetKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(targetKey);
      setSortDir('asc');
    }
  };

  const renderSortIndicator = (col: 'name' | 'sem' | 'category' | 'credits' | 'grade') => {
    if (col === 'grade') {
      if (sortKey === 'grade_desc') return ' ↓';
      if (sortKey === 'grade_asc') return ' ↑';
      return '';
    }
    const keyMap: Record<'name' | 'sem' | 'category' | 'credits', CourseSortKey> = {
      name: 'name_asc',
      sem: 'semester_asc',
      category: 'category',
      credits: 'credits_desc',
    };
    if (sortKey !== keyMap[col]) return '';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  };

  const toggleGroupCollapsed = (key: string) => {
    setCollapsedGroups((prev) => ({...prev, [key]: !prev[key]}));
  };

  const year1Keys = useMemo(
    () => groups.filter((g) => g.isYear1).map((g) => g.key),
    [groups],
  );
  const completedGroupKeys = useMemo(
    () => groups.filter((g) => g.isAllCompleted).map((g) => g.key),
    [groups],
  );
  const isYear1Collapsed =
    year1Keys.length > 0 && year1Keys.every((k) => Boolean(collapsedGroups[k]));
  const hasAnyCollapsed = groups.some((g) => Boolean(collapsedGroups[g.key]));

  const toggleYear1Groups = () => {
    setCollapsedGroups((prev) => {
      const next = {...prev};
      const collapse = !isYear1Collapsed;
      year1Keys.forEach((k) => {
        next[k] = collapse;
      });
      return next;
    });
  };

  const collapseCompletedGroups = () => {
    if (completedGroupKeys.length === 0) {
      showNotice('이수 완료된 학기가 아직 없습니다.', 'info');
      return;
    }
    setCollapsedGroups((prev) => {
      const next = {...prev};
      completedGroupKeys.forEach((k) => {
        next[k] = true;
      });
      return next;
    });
  };

  const expandAllGroups = () => setCollapsedGroups({});

  const getGroupDotTone = (tone: (typeof groups)[number]['tone']): StatusDotTone => {
    if (tone === 'default') return 'neutral';
    return tone;
  };

  const handleAddCourseSubmit = () => {
    if (!ccName.trim()) {
      showNotice('추가할 과목명을 입력해 주세요.', 'warning');
      return;
    }
    const abeekMap: Record<AcademicCourseType, 'ge' | 'msc' | 'major' | 'none'> = {
      freeElec: 'none',
      common: 'none',
      balance: 'none',
      basicLib: 'msc',
      majorBasic: 'msc',
      majorReq: 'major',
      majorElec: 'major',
    };
    onAddCustomCourse({
      sem: ccSem,
      academicType: ccType,
      abeekCat: abeekMap[ccType],
      cat:
        ccType === 'basicLib' || ccType === 'majorBasic'
          ? 'msc'
          : ccType === 'common' || ccType === 'balance' || ccType === 'freeElec'
            ? 'ge'
            : 'major',
      name: ccName.trim(),
      credits: ccCredits,
    });
    setCcName('');
    setShowAddCustom(false);
    showNotice('커스텀 과목을 추가했습니다.', 'success');
  };

  return (
    <div className="os-cw-root">
      {/* 1. Interactive Status Summary Bar (1-click instant filtering) */}
      <div className="os-cw-summary-bar os-no-print" role="region" aria-label="교과목 상태 요약 및 퀵필터">
        <div className="os-cw-summary-pills">
          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'all' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('all')}
          >
            <span>전체</span>
            <span className="os-cw-stat-count os-num">{summary.total}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'completed' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('completed')}
          >
            <span className="os-cw-stat-dot" data-tier="completed" />
            <span>이수</span>
            <span className="os-cw-stat-count os-num">{summary.completed}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'uncompleted' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('uncompleted')}
          >
            <span>미이수</span>
            <span className="os-cw-stat-count os-num">{summary.uncompleted}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'grade_a' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('grade_a')}
          >
            <span className="os-cw-stat-dot" data-tier="grade-a" />
            <span>A계열</span>
            <span className="os-cw-stat-count os-num">{summary.gradeA}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'grade_b' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('grade_b')}
          >
            <span className="os-cw-stat-dot" data-tier="grade-b" />
            <span>B계열</span>
            <span className="os-cw-stat-count os-num">{summary.gradeB}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${summary.retakeable > 0 ? ' is-retake-alert' : ''}${filterState.status === 'retakeable' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('retakeable')}
            title="학사내규 제10조: C+ 이하(C+~F) 재수강 가능 과목만 필터"
          >
            <span className="os-cw-stat-dot" data-tier="grade-retake" />
            <span>재수강 가능 C+↓</span>
            <span className="os-cw-stat-count os-num">{summary.retakeable}</span>
          </button>

          <button
            type="button"
            className={`os-cw-stat-pill${filterState.status === 'planned' ? ' is-active' : ''}`}
            onClick={() => toggleStatusFilter('planned')}
          >
            <span className="os-cw-stat-dot" data-tier="grade-plan" />
            <span>예정</span>
            <span className="os-cw-stat-count os-num">{summary.planned}</span>
          </button>
        </div>

        <span className="os-meta-line os-num">
          표시 {filteredAndSorted.length}/{allCourses.length} · 취득 {summary.earnedCredits}학점
          {summary.plannedCredits > 0 ? ` (+예정 ${summary.plannedCredits})` : ''}
        </span>
      </div>

      {/* 2. Compact 2-Row Control Bar */}
      <div className="os-cw-controls os-no-print">
        {/* Row 1: Group Mode Segmented + Collapse Shortcuts + Sort + Add Course */}
        <div className="os-cw-control-row">
          <div className="os-cw-control-group">
            <SegmentedControl
              ariaLabel="교과목 그룹 보기 전환"
              size="sm"
              value={groupMode}
              onChange={(v) => {
                startTransition(() => {
                  setGroupMode(v as CourseGroupMode);
                  setCollapsedGroups({});
                });
              }}
              options={[
                {value: 'semester', label: '학기별'},
                {value: 'category', label: '구분별'},
                {value: 'gradeTier', label: '성적별'},
                {value: 'flat', label: '전체표'},
              ]}
            />

            {groupMode === 'semester' && (
              <div className="os-cw-control-group">
                {year1Keys.length > 0 && (
                  <button
                    type="button"
                    className={`os-btn is-xs${isYear1Collapsed ? ' is-active' : ' is-ghost'}`}
                    onClick={toggleYear1Groups}
                  >
                    {isYear1Collapsed ? '1학년 펼치기' : '1학년 접기'}
                  </button>
                )}
                {completedGroupKeys.length > 0 && (
                  <button
                    type="button"
                    className="os-btn is-xs is-ghost"
                    onClick={collapseCompletedGroups}
                  >
                    이수완료 접기
                  </button>
                )}
                {hasAnyCollapsed && (
                  <button
                    type="button"
                    className="os-btn is-xs is-ghost"
                    onClick={expandAllGroups}
                  >
                    전체 펼치기
                  </button>
                )}
              </div>
            )}

            {(groupMode === 'category' || groupMode === 'gradeTier') && hasAnyCollapsed && (
              <button
                type="button"
                className="os-btn is-xs is-ghost"
                onClick={expandAllGroups}
              >
                전체 펼치기
              </button>
            )}
          </div>

          <div className="os-cw-control-group">
            <select
              className="os-select-sm"
              aria-label="교과목 정렬 기준"
              value={sortKey}
              onChange={(e) => handleSortDropdownChange(e.target.value as CourseSortKey)}
            >
              {COURSE_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  정렬: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="os-btn is-xs"
              onClick={() => setShowAddCustom((v) => !v)}
            >
              <Icon name="plus" size={12} />
              <span>과목 추가</span>
            </button>
          </div>
        </div>

        {/* Row 2: Search + Multi-Dimensional Dropdown Filters + Reset */}
        <div className="os-cw-control-row">
          <div className="os-search-box" style={{flex: '1 1 240px'}}>
            <Icon name="search" size={14} />
            <input
              type="text"
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              placeholder="과목명 · 학수번호 · 트랙 · 교수명 검색"
              aria-label="교과목 검색"
            />
            {courseSearch && (
              <button
                type="button"
                className="os-palette-clear-btn"
                onClick={() => setCourseSearch('')}
                aria-label="검색어 지우기"
              >
                <Icon name="x" size={13} />
              </button>
            )}
          </div>

          <div className="os-cw-control-group">
            <select
              className="os-select-sm"
              aria-label="학년 필터"
              value={filterState.year}
              onChange={(e) =>
                startTransition(() =>
                  setFilterState((prev) => ({
                    ...prev,
                    year: e.target.value as CourseYearFilter,
                  })),
                )
              }
            >
              <option value="all">학년: 전체</option>
              <option value="1">1학년</option>
              <option value="2">2학년</option>
              <option value="3">3학년</option>
              <option value="4">4학년</option>
            </select>

            <select
              className="os-select-sm"
              aria-label="이수구분 필터"
              value={filterState.category}
              onChange={(e) =>
                startTransition(() => {
                  setFilterState((prev) => ({
                    ...prev,
                    legacyPreset: undefined,
                    category: e.target.value as CourseCategoryFilter,
                  }));
                  if (courseFilter !== 'all') setCourseFilter('all');
                })
              }
            >
              <option value="all">구분: 전체</option>
              <option value="majorReq">전필</option>
              <option value="majorElec">전선</option>
              <option value="majorBasic">전기</option>
              <option value="common">공통필수</option>
              <option value="balance">균형교양</option>
              <option value="basicLib">학문기초</option>
              <option value="freeElec">교선/자선</option>
            </select>

            <select
              className="os-select-sm"
              aria-label="ABEEK 필터"
              value={filterState.abeek}
              onChange={(e) =>
                startTransition(() => {
                  setFilterState((prev) => ({
                    ...prev,
                    legacyPreset: undefined,
                    abeek: e.target.value as CourseAbeekFilter,
                  }));
                  if (courseFilter !== 'all') setCourseFilter('all');
                })
              }
            >
              <option value="all">ABEEK: 전체</option>
              <option value="msc">MSC</option>
              <option value="design">설계 (기초·요소·캡스톤)</option>
              <option value="lab">실험</option>
              <option value="ge">전문교양</option>
            </select>

            <select
              className="os-select-sm"
              aria-label="수학부담 필터"
              value={filterState.mathLoad}
              onChange={(e) =>
                startTransition(() => {
                  setFilterState((prev) => ({
                    ...prev,
                    legacyPreset: undefined,
                    mathLoad: e.target.value as CourseMathFilter,
                  }));
                  if (courseFilter !== 'all') setCourseFilter('all');
                })
              }
            >
              <option value="all">수학부담: 전체</option>
              <option value="low">낮음</option>
              <option value="mid">보통</option>
              <option value="high">높음</option>
            </select>

            {isFiltered && (
              <button
                type="button"
                className="os-btn is-xs is-ghost"
                onClick={resetAllFilters}
              >
                <Icon name="rotateCcw" size={12} />
                <span>필터 초기화</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Custom Course Adder */}
      {showAddCustom && (
        <div className="os-panel os-no-print">
          <div className="os-panel-pad" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <div className="os-grid-4">
              <select
                className="os-select-sm"
                aria-label="커스텀 과목 학기"
                value={ccSem}
                onChange={(e) => setCcSem(e.target.value)}
              >
                {ALL_SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
              </select>
              <select
                className="os-select-sm"
                aria-label="커스텀 과목 이수구분"
                value={ccType}
                onChange={(e) => setCcType(e.target.value as AcademicCourseType)}
              >
                <option value="freeElec">교선/자선 (총학점·GPA만)</option>
                <option value="majorElec">전공선택</option>
                <option value="majorReq">전공필수</option>
                <option value="balance">균형교양</option>
                <option value="common">공통필수</option>
                <option value="basicLib">학문기초(MSC)</option>
                <option value="majorBasic">전공기초(MSC)</option>
              </select>
              <input
                type="text"
                className="os-input"
                value={ccName}
                onChange={(e) => setCcName(e.target.value)}
                placeholder="과목명 (예: 현장실습IPP)"
                aria-label="커스텀 과목명"
              />
              <div style={{display: 'flex', gap: '6px'}}>
                <input
                  type="number"
                  min={1}
                  max={15}
                  className="os-input os-num"
                  style={{width: '72px'}}
                  value={ccCredits}
                  onChange={(e) =>
                    setCcCredits(Math.max(1, Math.min(15, Math.round(Number(e.target.value) || 3))))
                  }
                  aria-label="학점"
                />
                <button
                  type="button"
                  className="os-btn is-primary"
                  style={{flex: 1}}
                  onClick={handleAddCourseSubmit}
                >
                  추가
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Main Data View (Desktop Unified Sticky Table + Mobile 2-Line Carbon List) */}
      {filteredAndSorted.length === 0 ? (
        <EmptyState
          icon="bookOpen"
          title="조건에 해당하는 교과목이 없습니다"
          description="검색어나 필터 조건을 조정하거나 초기화해 전체 교과목을 확인하세요."
          action={{
            label: '필터 초기화',
            icon: 'rotateCcw',
            onClick: resetAllFilters,
          }}
        />
      ) : (
        <>
          {/* Desktop Single-Scroll Precision Table */}
          <div className="os-cw-table-wrap">
            <table className="os-cw-table">
              <colgroup>
                <col style={{width: '36%'}} />
                <col style={{width: '8%'}} />
                <col style={{width: '12%'}} />
                <col style={{width: '12%'}} />
                <col style={{width: '6%'}} />
                <col style={{width: '14%'}} />
                <col style={{width: '12%'}} />
              </colgroup>
              <thead>
                <tr>
                  <th
                    className="is-sortable"
                    onClick={() => handleHeaderSort('name')}
                  >
                    과목명{renderSortIndicator('name')}
                  </th>
                  <th
                    className="is-sortable"
                    onClick={() => handleHeaderSort('sem')}
                  >
                    학기{renderSortIndicator('sem')}
                  </th>
                  <th
                    className="is-sortable"
                    onClick={() => handleHeaderSort('category')}
                  >
                    구분{renderSortIndicator('category')}
                  </th>
                  <th>ABEEK</th>
                  <th
                    className="is-sortable is-right"
                    onClick={() => handleHeaderSort('credits')}
                  >
                    학점{renderSortIndicator('credits')}
                  </th>
                  <th
                    className="is-sortable"
                    onClick={() => handleHeaderSort('grade')}
                  >
                    내 성적{renderSortIndicator('grade')}
                  </th>
                  <th>1순위 교수</th>
                </tr>
              </thead>

              {groups.map((group) => {
                const isCollapsed = groupMode !== 'flat' && Boolean(collapsedGroups[group.key]);

                return (
                  <tbody key={group.key}>
                    {groupMode !== 'flat' && (
                      <tr className="os-cw-group-row">
                        <td colSpan={7}>
                          <button
                            type="button"
                            className="os-cw-group-btn"
                            aria-expanded={!isCollapsed}
                            onClick={() => toggleGroupCollapsed(group.key)}
                          >
                            <span className="os-cw-group-lead">
                              <Icon
                                name={isCollapsed ? 'chevronRight' : 'chevronDown'}
                                size={14}
                              />
                              <StatusDot tone={getGroupDotTone(group.tone)} size={6} />
                              <span className="os-cw-group-title">{group.label}</span>
                              {group.subLabel && (
                                <span className="os-cw-group-sub os-num">{group.subLabel}</span>
                              )}
                            </span>

                            <span className="os-cw-group-metrics os-num">
                              <span>{group.courseCount}과목</span>
                              <span>총 {group.totalCredits}학점</span>
                              <span>이수 {group.earnedCredits}학점</span>
                              {group.gpa !== null && (
                                <span className="os-cw-group-gpa">
                                  평점 {group.gpa.toFixed(2)}
                                </span>
                              )}
                            </span>
                          </button>
                        </td>
                      </tr>
                    )}

                    {!isCollapsed &&
                      group.courses.map((c) => {
                        const g = grades[c.id] || '';
                        const earned = isGradeEarned(g);
                        const plan = g === 'PLAN';
                        const broken = academicStats.brokenCourseIds.has(c.id);
                        const termBad = academicStats.termMismatchIds.has(c.id);
                        const effSem = getEffectiveSem(c, simConfig);
                        const mathLoad: MathLevel = getCourseMathLoad(c);
                        const topProf = topSyllabusByCourseId.get(c.id);
                        const isHl = highlightedCourseId === c.id;
                        const shortName = c.name.split(' [')[0];
                        const gradeTier = getGradeVisualTier(g);
                        const abeekText = formatAbeekLabel(c);
                        const abeekKind = getAbeekVisualKind(c);
                        const dotTone: StatusDotTone = broken
                          ? 'danger'
                          : gradeTier === 'grade-a'
                            ? 'success'
                            : gradeTier === 'grade-b'
                              ? 'info'
                              : gradeTier === 'grade-retake'
                                ? 'warning'
                                : gradeTier === 'grade-fail'
                                  ? 'danger'
                                  : earned
                                    ? 'success'
                                    : plan
                                      ? 'accent'
                                      : 'neutral';

                        return (
                          <tr
                            key={c.id}
                            data-entity-id={c.id}
                            className={[
                              'os-cw-row',
                              broken ? 'is-broken' : '',
                              !earned && !plan ? 'is-uncompleted' : '',
                              isHl ? 'os-focus-highlight' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            onClick={() => onSelectCourse(c.id)}
                          >
                            <td>
                              <div className="os-cw-name-cell">
                                <StatusDot tone={dotTone} size={6} />
                                <div className="os-cw-name-wrap">
                                  <div className="os-cw-name-line">
                                    <span className="os-cw-course-name" title={c.name}>
                                      {shortName}
                                    </span>
                                    {mathLoad === 'high' && (
                                      <span className="os-cw-math-warn">수식 높음</span>
                                    )}
                                  </div>
                                  {(c.code || termBad) && (
                                    <div className="os-cw-code-meta">
                                      {c.code && <span className="os-cw-code-mono">{c.code}</span>}
                                      {termBad && (
                                        <span style={{color: 'var(--os-warning)'}}>
                                          {getCourseOpenTerm(c)}학기 개설
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="os-num" style={{color: 'var(--os-ink-muted)', whiteSpace: 'nowrap'}}>
                              {formatCompactSem(effSem)}
                            </td>

                            <td style={{whiteSpace: 'nowrap'}}>
                              <span className="os-cw-cat-label" data-cat={c.academicType}>
                                {COURSE_CATEGORY_SHORT_LABELS[c.academicType] || '전선'}
                              </span>
                            </td>

                            <td style={{whiteSpace: 'nowrap'}}>
                              {abeekText !== '-' ? (
                                <span className="os-cw-abeek-label" data-kind={abeekKind}>
                                  {abeekText}
                                </span>
                              ) : (
                                <span style={{color: 'var(--os-ink-faint)'}}>—</span>
                              )}
                            </td>

                            <td
                              className="os-num"
                              style={{textAlign: 'right', color: 'var(--os-ink-body)', fontWeight: 500}}
                            >
                              {c.credits}
                            </td>

                            <td onClick={(e) => e.stopPropagation()}>
                              <select
                                className="os-grade-select os-num"
                                data-grade-tier={gradeTier}
                                aria-label={`${shortName} 성적`}
                                value={g}
                                onChange={(e) => onSetCourseGrade(c.id, e.target.value)}
                              >
                                {CLEAN_GRADE_OPTIONS.map((o) => (
                                  <option key={o.val} value={o.val}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td onClick={(e) => e.stopPropagation()}>
                              {topProf ? (
                                <button
                                  type="button"
                                  className="os-cw-prof-btn"
                                  title={`${topProf.professorName} 강의계획서 분석 보기 (적합도 ${topProf.profileFit.fitScore}점)`}
                                  onClick={() =>
                                    onOpenSyllabus(getCourseGroupKey(topProf), topProf.id)
                                  }
                                >
                                  <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                                    {topProf.professorName}
                                  </span>
                                  <span className="os-cw-prof-fit os-num">
                                    {topProf.profileFit.fitScore}
                                  </span>
                                </button>
                              ) : (
                                <span className="os-cw-prof-empty">
                                  <span className="os-cw-prof-dash">—</span>
                                  <button
                                    type="button"
                                    className="os-cw-prof-cta"
                                    onClick={() => onOpenSyllabus()}
                                  >
                                    <span>계획서 추가</span>
                                    <Icon name="arrowRight" size={11} />
                                  </button>
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                );
              })}
            </table>
          </div>

          {/* Mobile 2-Line Carbon List Cards (< 768px) */}
          <div className="os-cw-mobile-list">
            {groups.map((group) => {
              const isCollapsed = groupMode !== 'flat' && Boolean(collapsedGroups[group.key]);

              return (
                <div key={group.key} className="os-cw-mobile-group">
                  {groupMode !== 'flat' && (
                    <button
                      type="button"
                      className="os-cw-group-btn"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleGroupCollapsed(group.key)}
                    >
                      <span className="os-cw-group-lead">
                        <Icon name={isCollapsed ? 'chevronRight' : 'chevronDown'} size={14} />
                        <StatusDot tone={getGroupDotTone(group.tone)} size={6} />
                        <span className="os-cw-group-title">{group.label}</span>
                      </span>
                      <span className="os-cw-group-metrics os-num">
                        <span>{group.earnedCredits}/{group.totalCredits}학점</span>
                        {group.gpa !== null && (
                          <span className="os-cw-group-gpa">{group.gpa.toFixed(2)}</span>
                        )}
                      </span>
                    </button>
                  )}

                  {!isCollapsed &&
                    group.courses.map((c) => {
                      const g = grades[c.id] || '';
                      const earned = isGradeEarned(g);
                      const plan = g === 'PLAN';
                      const broken = academicStats.brokenCourseIds.has(c.id);
                      const effSem = getEffectiveSem(c, simConfig);
                      const shortName = c.name.split(' [')[0];
                      const gradeTier = getGradeVisualTier(g);
                      const dotTone: StatusDotTone = broken
                        ? 'danger'
                        : gradeTier === 'grade-a'
                          ? 'success'
                          : gradeTier === 'grade-b'
                            ? 'info'
                            : gradeTier === 'grade-retake'
                              ? 'warning'
                              : gradeTier === 'grade-fail'
                                ? 'danger'
                                : earned
                                  ? 'success'
                                  : plan
                                    ? 'accent'
                                    : 'neutral';

                      return (
                        <div
                          key={c.id}
                          data-entity-id={c.id}
                          className={`os-cw-mobile-row${broken ? ' is-broken' : ''}`}
                          onClick={() => onSelectCourse(c.id)}
                        >
                          <div style={{display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1}}>
                            <StatusDot tone={dotTone} size={6} />
                            <div style={{minWidth: 0, flex: 1}}>
                              <div className="os-cw-course-name" style={{fontSize: '13.5px'}}>
                                {shortName}
                              </div>
                              <div className="os-meta-line os-num">
                                {formatCompactSem(effSem)} · {COURSE_CATEGORY_SHORT_LABELS[c.academicType]} · {c.credits}학점
                                {formatAbeekLabel(c) !== '-' ? ` · ${formatAbeekLabel(c)}` : ''}
                              </div>
                            </div>
                          </div>

                          <div onClick={(e) => e.stopPropagation()} style={{flexShrink: 0}}>
                            <select
                              className="os-grade-select os-num"
                              data-grade-tier={gradeTier}
                              aria-label={`${shortName} 성적`}
                              value={g}
                              onChange={(e) => onSetCourseGrade(c.id, e.target.value)}
                            >
                              {CLEAN_GRADE_OPTIONS.map((o) => (
                                <option key={o.val} value={o.val}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
