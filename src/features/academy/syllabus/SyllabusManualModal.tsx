import {useEffect, useMemo, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '../../../components/ui/Icon';
import {
  DEFAULT_TARGET_SEMESTER,
  SYLLABUS_PRIORITY_OPTIONS,
  TARGET_SEMESTER_OPTIONS,
  createManualSyllabusEntry,
  matchCourseFromCatalog,
} from '../../../core/syllabusEngine';
import {COURSES_25} from '../../../data/curriculum_25';
import type {
  SyllabusAnalysisEntry,
  SyllabusCommFitLevel,
  SyllabusCourseCategory,
  SyllabusLectureLanguage,
  SyllabusLoadLevel,
  SyllabusPriority,
} from '../../../types/domain';

interface SyllabusManualModalProps {
  isOpen: boolean;
  targetSemester: string;
  editingEntry?: SyllabusAnalysisEntry | null;
  onClose: () => void;
  onSave: (entry: SyllabusAnalysisEntry, isEdit: boolean) => void;
}

export function SyllabusManualModal({
  isOpen,
  targetSemester,
  editingEntry,
  onClose,
  onSave,
}: SyllabusManualModalProps) {
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [matchedCourseId, setMatchedCourseId] = useState<string>('');
  const [courseCategory, setCourseCategory] = useState<SyllabusCourseCategory>('전공/기초');
  const [professorName, setProfessorName] = useState('');
  const [section, setSection] = useState('001');
  const [sourceSemester, setSourceSemester] = useState(targetSemester || DEFAULT_TARGET_SEMESTER);
  const [credits, setCredits] = useState(3);
  const [scheduleText, setScheduleText] = useState('');
  const [lectureLanguage, setLectureLanguage] = useState<SyllabusLectureLanguage>('한국어');
  const [textbooksRaw, setTextbooksRaw] = useState('');
  const [codingLevel, setCodingLevel] = useState<SyllabusLoadLevel>('낮음');
  const [mathLevel, setMathLevel] = useState<SyllabusLoadLevel>('보통');
  const [commLevel, setCommLevel] = useState<SyllabusCommFitLevel>('보통');
  const [strategySummary, setStrategySummary] = useState('');
  const [priority, setPriority] = useState<SyllabusPriority>('미지정');
  const [personalMemo, setPersonalMemo] = useState('');
  const [formError, setFormError] = useState('');

  const courseOptions = useMemo(
    () => [
      {value: '', label: '연결 안 함 (교양/기타 또는 자동 분류)'},
      ...COURSES_25.map((c) => ({
        value: c.id,
        label: `${c.code ? `[${c.code}] ` : ''}${c.name.split(' [')[0]} (${c.sem})`,
      })),
    ],
    [],
  );

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    if (editingEntry) {
      setCourseCode(editingEntry.courseCode);
      setCourseName(editingEntry.courseName);
      setMatchedCourseId(editingEntry.matchedCourseId || '');
      setCourseCategory(editingEntry.courseCategory);
      setProfessorName(editingEntry.professorName);
      setSection(editingEntry.section);
      setSourceSemester(editingEntry.sourceSemester);
      setCredits(editingEntry.facts.credits ?? 3);
      setScheduleText(editingEntry.facts.scheduleText === '미기재' ? '' : editingEntry.facts.scheduleText);
      setLectureLanguage(editingEntry.facts.lectureLanguage);
      setTextbooksRaw(editingEntry.facts.textbooks.join('\n'));
      setCodingLevel(editingEntry.profileFit.codingLoad.level);
      setMathLevel(editingEntry.profileFit.mathLoad.level);
      setCommLevel(editingEntry.profileFit.communicationFit.level);
      setStrategySummary(editingEntry.aiInsights.strategySummary);
      setPriority(editingEntry.userMeta.priority);
      setPersonalMemo(editingEntry.userMeta.personalMemo);
    } else {
      setCourseCode('');
      setCourseName('');
      setMatchedCourseId('');
      setCourseCategory('전공/기초');
      setProfessorName('');
      setSection('001');
      setSourceSemester(targetSemester || DEFAULT_TARGET_SEMESTER);
      setCredits(3);
      setScheduleText('');
      setLectureLanguage('한국어');
      setTextbooksRaw('');
      setCodingLevel('낮음');
      setMathLevel('보통');
      setCommLevel('보통');
      setStrategySummary('');
      setPriority('미지정');
      setPersonalMemo('');
    }
  }, [isOpen, editingEntry, targetSemester]);

  const handleSubmit = () => {
    if (!courseName.trim() || !professorName.trim()) {
      setFormError('과목명과 교수명은 필수 입력 항목입니다.');
      return;
    }

    let finalCourseId: string | null = matchedCourseId || null;
    if (!finalCourseId && !editingEntry) {
      const auto = matchCourseFromCatalog(courseCode, courseName);
      if (auto) finalCourseId = auto.id;
    }

    const textbooks = textbooksRaw
      .split(/\n+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const entry = createManualSyllabusEntry({
      courseCode,
      courseName,
      matchedCourseId: finalCourseId,
      courseCategory,
      professorName,
      section,
      sourceSemester,
      targetSemester: editingEntry?.targetSemester || targetSemester,
      credits: Number.isFinite(credits) ? credits : null,
      scheduleText,
      lectureLanguage,
      textbooks,
      codingLevel,
      mathLevel,
      commLevel,
      strategySummary,
      priority,
      personalMemo,
      existingId: editingEntry?.id,
      existingEntry: editingEntry || undefined,
    });

    onSave(entry, Boolean(editingEntry));
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      width={660}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name={editingEntry ? 'edit' : 'plus'} size={16} />
              </span>
            }
            title={editingEntry ? '강의계획서 · 분반 정보 수정' : '강의계획서 · 교수님 수동 추가'}
            subtitle="COURSES_25(98과목) 연결 또는 교양/기타 그룹 등록"
            onOpenChange={(open) => !open && onClose()}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <div className="os-grid-2">
          <TextInput
            label="과목명 *"
            size="sm"
            value={courseName}
            onChange={setCourseName}
            placeholder="예: 전기회로, 경영학"
          />
          <TextInput
            label="학수번호 (선택)"
            size="sm"
            value={courseCode}
            onChange={setCourseCode}
            placeholder="예: 011312"
          />
        </div>

        <div className="os-grid-2">
          <Selector
            label="COURSES_25 교과목 연결"
            size="sm"
            hasSearch
            value={matchedCourseId}
            onChange={(val) => {
              const id = val ?? '';
              setMatchedCourseId(id);
              const found = COURSES_25.find((c) => c.id === id);
              if (found) {
                setCourseCategory('전공/기초');
                if (!courseName.trim()) setCourseName(found.name.split(' [')[0]);
                if (!courseCode.trim() && found.code) setCourseCode(found.code);
                setCredits(found.credits);
              }
            }}
            options={courseOptions}
          />
          <Selector
            label="분류 그룹"
            size="sm"
            value={courseCategory}
            onChange={(val) => val && setCourseCategory(val as SyllabusCourseCategory)}
            options={[
              {value: '전공/기초', label: '전공/기초'},
              {value: '교양/기타', label: '교양/기타'},
            ]}
          />
        </div>

        <div className="os-grid-3">
          <TextInput
            label="교수명 *"
            size="sm"
            value={professorName}
            onChange={setProfessorName}
            placeholder="예: 김준엽"
          />
          <TextInput
            label="분반"
            size="sm"
            value={section}
            onChange={setSection}
            placeholder="예: 001"
          />
          <Selector
            label="PDF 기준 학기"
            size="sm"
            value={sourceSemester}
            onChange={(val) => val && setSourceSemester(val)}
            options={[
              ...Array.from(
                new Set(['미기재', '2024-1', '2024-2', '2025-1', '2025-2', '2026-1', ...TARGET_SEMESTER_OPTIONS, sourceSemester]),
              ).map((sem) => ({value: sem, label: sem})),
            ]}
          />
        </div>

        <div className="os-grid-3">
          <NumberInput
            label="학점"
            size="sm"
            min={1}
            max={9}
            value={credits}
            onChange={(v) => setCredits(Math.max(1, Math.min(9, Math.round(v || 3))))}
          />
          <Selector
            label="강의언어"
            size="sm"
            value={lectureLanguage}
            onChange={(val) => val && setLectureLanguage(val as SyllabusLectureLanguage)}
            options={[
              {value: '한국어', label: '한국어'},
              {value: '영어', label: '영어'},
              {value: '혼용', label: '혼용'},
              {value: '미기재', label: '미기재'},
            ]}
          />
          <Selector
            label="선호 픽"
            size="sm"
            value={priority}
            onChange={(val) => val && setPriority(val as SyllabusPriority)}
            options={SYLLABUS_PRIORITY_OPTIONS.map((p) => ({value: p, label: p}))}
          />
        </div>

        <TextInput
          label="강의시간 / 강의실 (PDF 기준)"
          size="sm"
          value={scheduleText}
          onChange={setScheduleText}
          placeholder="예: 월/수 10:30-12:00 (충무관 301호)"
        />

        <div className="os-grid-3">
          <Selector
            label="코딩 부담"
            size="sm"
            value={codingLevel}
            onChange={(val) => val && setCodingLevel(val as SyllabusLoadLevel)}
            options={[
              {value: '낮음', label: '낮음'},
              {value: '보통', label: '보통'},
              {value: '높음', label: '높음'},
            ]}
          />
          <Selector
            label="수학 부담"
            size="sm"
            value={mathLevel}
            onChange={(val) => val && setMathLevel(val as SyllabusLoadLevel)}
            options={[
              {value: '낮음', label: '낮음'},
              {value: '보통', label: '보통'},
              {value: '높음', label: '높음'},
            ]}
          />
          <Selector
            label="소통·기획 강점 활용"
            size="sm"
            value={commLevel}
            onChange={(val) => val && setCommLevel(val as SyllabusCommFitLevel)}
            options={[
              {value: '유리', label: '유리'},
              {value: '보통', label: '보통'},
              {value: '해당없음', label: '해당없음'},
            ]}
          />
        </div>

        <TextArea
          label="주교재 (줄바꿈 구분)"
          rows={2}
          value={textbooksRaw}
          onChange={setTextbooksRaw}
          placeholder="예: 회로이론 Alexander & Sadiku 7판"
        />

        <TextArea
          label="핵심 대응 전략"
          rows={2}
          value={strategySummary}
          onChange={setStrategySummary}
          placeholder="이 분반 선택 시 공부·학점 방어 전략"
        />

        <TextArea
          label="개인 메모"
          rows={2}
          value={personalMemo}
          onChange={setPersonalMemo}
          placeholder="수강신청 우선순위 근거, 선배 조언 등"
        />

        {formError && (
          <HStack>
            <span style={{color: 'var(--color-text-error, #BE123C)', fontSize: '0.85rem', fontWeight: 700}}>
              {formError}
            </span>
          </HStack>
        )}

            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button label="저장" variant="primary" onClick={handleSubmit} />
              <Button label="취소" variant="ghost" onClick={onClose} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
