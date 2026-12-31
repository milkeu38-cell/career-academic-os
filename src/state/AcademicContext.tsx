import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_ACADEMIC_META,
  computeAcademicStats,
  getAllCourses,
  isGradeEarned,
} from '../core/academicEngine';
import {
  KEYS,
  normalizeInternshipPlan,
  parseStoredValue,
  readJson,
  writeJson,
} from '../core/storage';
import {previewAndMergeSyllabi} from '../core/syllabusEngine';
import {YEAR1_COMPLETED_PRESET_IDS} from '../data/curriculum_25';
import type {
  AcademicMeta,
  AcademicStats,
  Course,
  InternshipPlanState,
  SimConfig,
  SyllabusAnalysisEntry,
} from '../types/domain';
import {usePortfolioActions} from './PortfolioAiContext';

const DEFAULT_SIM_CONFIG: SimConfig = {
  maxCredits: 18,
  overrides: {},
};

export interface AcademicStateValue {
  grades: Record<string, string>;
  customCourses: Course[];
  academicMeta: AcademicMeta;
  simConfig: SimConfig;
  syllabusAnalyses: SyllabusAnalysisEntry[];
  internshipPlan: InternshipPlanState;
  allCourses: Course[];
  academicStats: AcademicStats;
}

export interface AcademicActionsValue {
  setCourseGrade: (courseId: string, gradeVal: string) => void;
  replaceGradesAndSim: (nextGrades: Record<string, string>, nextSim: SimConfig) => void;
  applyYear1Preset: () => number;
  addCustomCourse: (c: Partial<Course>) => void;
  deleteCustomCourse: (id: string) => void;
  updateAcademicMeta: (next: AcademicMeta) => void;
  updateSimConfig: (next: SimConfig) => void;
  saveSyllabusAnalyses: (list: SyllabusAnalysisEntry[]) => void;
  upsertSyllabusEntries: (
    incoming: SyllabusAnalysisEntry[],
  ) => {addedCount: number; updatedCount: number};
  updateSyllabusEntry: (
    id: string,
    updater: (prev: SyllabusAnalysisEntry) => SyllabusAnalysisEntry,
  ) => void;
  deleteSyllabusEntry: (id: string) => void;
  updateInternshipPlan: (patch: Partial<InternshipPlanState>) => void;
  hydrateAcademicData: (hydrated: Record<string, string>) => void;
}

const AcademicStateContext = createContext<AcademicStateValue | null>(null);
const AcademicActionsContext = createContext<AcademicActionsValue | null>(null);

function filterValidSyllabi(list: unknown): SyllabusAnalysisEntry[] {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is SyllabusAnalysisEntry =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as SyllabusAnalysisEntry).id === 'string' &&
      typeof (item as SyllabusAnalysisEntry).courseName === 'string' &&
      typeof (item as SyllabusAnalysisEntry).professorName === 'string',
  );
}

export function AcademicProvider({children}: {children: React.ReactNode}) {
  const {refreshMeta, createLocalSnapshot} = usePortfolioActions();

  const [grades, setGrades] = useState<Record<string, string>>(() => {
    const map = readJson<Record<string, string>>(KEYS.courseGrades, {});
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  });

  const [customCourses, setCustomCourses] = useState<Course[]>(() => {
    const list = readJson<Course[]>(KEYS.customCourses, []);
    return Array.isArray(list) ? list : [];
  });

  const [academicMeta, setAcademicMeta] = useState<AcademicMeta>(() => {
    const saved = readJson<Partial<AcademicMeta>>(KEYS.academicMeta, {});
    return {
      ...DEFAULT_ACADEMIC_META,
      ...(saved || {}),
      classic: {...DEFAULT_ACADEMIC_META.classic, ...(saved?.classic || {})},
    };
  });

  const [simConfig, setSimConfig] = useState<SimConfig>(() => {
    const saved = readJson<Partial<SimConfig>>(KEYS.simConfig, {});
    const mc = Number(saved?.maxCredits);
    return {
      maxCredits: [15, 18, 19, 21].includes(mc) ? mc : DEFAULT_SIM_CONFIG.maxCredits,
      overrides:
        saved?.overrides && typeof saved.overrides === 'object' && !Array.isArray(saved.overrides)
          ? saved.overrides
          : {},
    };
  });

  const [syllabusAnalyses, setSyllabusAnalysesState] = useState<SyllabusAnalysisEntry[]>(() =>
    filterValidSyllabi(readJson<unknown>(KEYS.syllabusAnalyses, [])),
  );

  const [internshipPlan, setInternshipPlan] = useState<InternshipPlanState>(() =>
    normalizeInternshipPlan(readJson<unknown>(KEYS.internshipPlan, null)),
  );

  const persistGrades = useCallback(
    (map: Record<string, string>) => {
      writeJson(KEYS.courseGrades, map);
      writeJson(
        KEYS.takenCourses,
        Object.entries(map)
          .filter(([, g]) => isGradeEarned(g))
          .map(([id]) => id),
      );
      refreshMeta();
    },
    [refreshMeta],
  );

  const setCourseGrade = useCallback(
    (courseId: string, gradeVal: string) => {
      setGrades((prev) => {
        const next = {...prev};
        if (!gradeVal) delete next[courseId];
        else next[courseId] = gradeVal;
        persistGrades(next);
        return next;
      });
    },
    [persistGrades],
  );

  const replaceGradesAndSim = useCallback(
    (nextGrades: Record<string, string>, nextSim: SimConfig) => {
      void createLocalSnapshot('시간표·수강계획 일괄 변경 직전');
      setGrades(nextGrades);
      setSimConfig(nextSim);
      persistGrades(nextGrades);
      writeJson(KEYS.simConfig, nextSim);
      refreshMeta();
    },
    [createLocalSnapshot, persistGrades, refreshMeta],
  );

  const applyYear1Preset = useCallback(() => {
    let added = 0;
    setGrades((prev) => {
      const next = {...prev};
      YEAR1_COMPLETED_PRESET_IDS.forEach((id) => {
        if (!next[id]) {
          next[id] = 'P';
          added++;
        }
      });
      if (added > 0) persistGrades(next);
      return next;
    });
    return added;
  }, [persistGrades]);

  const addCustomCourse = useCallback(
    (c: Partial<Course>) => {
      const item: Course = {
        id: `cc-${Date.now()}`,
        sem: c.sem || '2학년 1학기',
        academicType: c.academicType || 'freeElec',
        abeekCat: c.abeekCat || 'none',
        cat: c.cat || 'ge',
        name: c.name || '사용자 등록 과목',
        credits: Math.max(1, Math.min(15, Number(c.credits) || 3)),
        priority: 'rec',
        coding: '없음',
        tracks: ['사용자 추가'],
        prereqIds: [],
        tip:
          c.academicType === 'freeElec'
            ? '사용자 직접 등록 (교선/자선 — 총학점·전체GPA만 합산)'
            : '사용자 직접 등록 과목',
        custom: true,
        openTerm: 'both',
        mathLoad: 'low',
      };
      setCustomCourses((prev) => {
        const next = [...prev, item];
        writeJson(KEYS.customCourses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteCustomCourse = useCallback(
    (id: string) => {
      setCustomCourses((prev) => {
        const next = prev.filter((c) => c.id !== id);
        writeJson(KEYS.customCourses, next);
        return next;
      });
      setGrades((prev) => {
        if (!(id in prev)) return prev;
        const next = {...prev};
        delete next[id];
        persistGrades(next);
        return next;
      });
      setSimConfig((prev) => {
        if (!(id in prev.overrides)) return prev;
        const overrides = {...prev.overrides};
        delete overrides[id];
        const next = {...prev, overrides};
        writeJson(KEYS.simConfig, next);
        return next;
      });
      refreshMeta();
    },
    [persistGrades, refreshMeta],
  );

  const updateAcademicMeta = useCallback(
    (next: AcademicMeta) => {
      setAcademicMeta(next);
      writeJson(KEYS.academicMeta, next);
      refreshMeta();
    },
    [refreshMeta],
  );

  const updateSimConfig = useCallback(
    (next: SimConfig) => {
      setSimConfig(next);
      writeJson(KEYS.simConfig, next);
      refreshMeta();
    },
    [refreshMeta],
  );

  const saveSyllabusAnalyses = useCallback(
    (list: SyllabusAnalysisEntry[]) => {
      setSyllabusAnalysesState(list);
      writeJson(KEYS.syllabusAnalyses, list);
      refreshMeta();
    },
    [refreshMeta],
  );

  const upsertSyllabusEntries = useCallback(
    (incoming: SyllabusAnalysisEntry[]) => {
      let addedCount = 0;
      let updatedCount = 0;
      setSyllabusAnalysesState((prev) => {
        const res = previewAndMergeSyllabi(prev, incoming);
        addedCount = res.addedCount;
        updatedCount = res.updatedCount;
        writeJson(KEYS.syllabusAnalyses, res.merged);
        return res.merged;
      });
      refreshMeta();
      return {addedCount, updatedCount};
    },
    [refreshMeta],
  );

  const updateSyllabusEntry = useCallback(
    (id: string, updater: (prev: SyllabusAnalysisEntry) => SyllabusAnalysisEntry) => {
      setSyllabusAnalysesState((prev) => {
        const next = prev.map((item) =>
          item.id === id ? {...updater(item), updatedAt: new Date().toISOString()} : item,
        );
        writeJson(KEYS.syllabusAnalyses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const deleteSyllabusEntry = useCallback(
    (id: string) => {
      setSyllabusAnalysesState((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeJson(KEYS.syllabusAnalyses, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const updateInternshipPlan = useCallback(
    (patch: Partial<InternshipPlanState>) => {
      setInternshipPlan((prev) => {
        const next = normalizeInternshipPlan({
          ...prev,
          ...patch,
          fourChecks: {
            ...prev.fourChecks,
            ...(patch.fourChecks || {}),
          },
          updatedAt: new Date().toISOString(),
        });
        writeJson(KEYS.internshipPlan, next);
        return next;
      });
      refreshMeta();
    },
    [refreshMeta],
  );

  const hydrateAcademicData = useCallback((hydrated: Record<string, string>) => {
    if (hydrated[KEYS.courseGrades]) {
      const map = parseStoredValue<Record<string, string>>(hydrated[KEYS.courseGrades], {});
      if (map && typeof map === 'object' && !Array.isArray(map)) setGrades(map);
    }
    if (hydrated[KEYS.customCourses]) {
      const list = parseStoredValue<Course[]>(hydrated[KEYS.customCourses], []);
      if (Array.isArray(list)) setCustomCourses(list);
    }
    if (hydrated[KEYS.academicMeta]) {
      const saved = parseStoredValue<Partial<AcademicMeta>>(hydrated[KEYS.academicMeta], {});
      setAcademicMeta({
        ...DEFAULT_ACADEMIC_META,
        ...(saved || {}),
        classic: {...DEFAULT_ACADEMIC_META.classic, ...(saved?.classic || {})},
      });
    }
    if (hydrated[KEYS.simConfig]) {
      const saved = parseStoredValue<Partial<SimConfig>>(hydrated[KEYS.simConfig], {});
      const mc = Number(saved?.maxCredits);
      setSimConfig({
        maxCredits: [15, 18, 19, 21].includes(mc) ? mc : DEFAULT_SIM_CONFIG.maxCredits,
        overrides:
          saved?.overrides && typeof saved.overrides === 'object' && !Array.isArray(saved.overrides)
            ? saved.overrides
            : {},
      });
    }
    if (hydrated[KEYS.syllabusAnalyses]) {
      setSyllabusAnalysesState(
        filterValidSyllabi(parseStoredValue<unknown>(hydrated[KEYS.syllabusAnalyses], [])),
      );
    }
    if (hydrated[KEYS.internshipPlan]) {
      setInternshipPlan(
        normalizeInternshipPlan(parseStoredValue<unknown>(hydrated[KEYS.internshipPlan], null)),
      );
    }
  }, []);

  const allCourses = useMemo(() => getAllCourses(customCourses), [customCourses]);
  const academicStats = useMemo(
    () => computeAcademicStats(allCourses, grades, simConfig, academicMeta),
    [allCourses, grades, simConfig, academicMeta],
  );

  const stateValue = useMemo<AcademicStateValue>(
    () => ({
      grades,
      customCourses,
      academicMeta,
      simConfig,
      syllabusAnalyses,
      internshipPlan,
      allCourses,
      academicStats,
    }),
    [
      grades,
      customCourses,
      academicMeta,
      simConfig,
      syllabusAnalyses,
      internshipPlan,
      allCourses,
      academicStats,
    ],
  );

  const actionsValue = useMemo<AcademicActionsValue>(
    () => ({
      setCourseGrade,
      replaceGradesAndSim,
      applyYear1Preset,
      addCustomCourse,
      deleteCustomCourse,
      updateAcademicMeta,
      updateSimConfig,
      saveSyllabusAnalyses,
      upsertSyllabusEntries,
      updateSyllabusEntry,
      deleteSyllabusEntry,
      updateInternshipPlan,
      hydrateAcademicData,
    }),
    [
      setCourseGrade,
      replaceGradesAndSim,
      applyYear1Preset,
      addCustomCourse,
      deleteCustomCourse,
      updateAcademicMeta,
      updateSimConfig,
      saveSyllabusAnalyses,
      upsertSyllabusEntries,
      updateSyllabusEntry,
      deleteSyllabusEntry,
      updateInternshipPlan,
      hydrateAcademicData,
    ],
  );

  return (
    <AcademicActionsContext.Provider value={actionsValue}>
      <AcademicStateContext.Provider value={stateValue}>
        {children}
      </AcademicStateContext.Provider>
    </AcademicActionsContext.Provider>
  );
}

export function useAcademicState(): AcademicStateValue {
  const ctx = useContext(AcademicStateContext);
  if (!ctx) throw new Error('useAcademicState must be used inside AcademicProvider');
  return ctx;
}

export function useAcademicActions(): AcademicActionsValue {
  const ctx = useContext(AcademicActionsContext);
  if (!ctx) throw new Error('useAcademicActions must be used inside AcademicProvider');
  return ctx;
}
