import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {COURSE_CAPTURE_TOOLS, getEffectiveSem} from '../../core/academicEngine';
import {lintEngineeringText} from '../../core/utils';
import {
  useAcademicState,
  usePortfolioActions,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import {Icon} from '../ui/Icon';

function CourseCaptureModalContent({captureCourseId}: {captureCourseId: string}) {
  const {
    setCaptureCourseId,
    setActiveTab,
    setAiMode,
    setStarSelectedArchiveId,
    showNotice,
  } = useUiActions();
  const {allCourses, grades, simConfig} = useAcademicState();
  const {addArchiveItem} = usePortfolioActions();

  const course = allCourses.find((c) => c.id === captureCourseId) || null;
  const [cat, setCat] = useState('전공실험/프로젝트');
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [tools, setTools] = useState<string[]>([]);

  useEffect(() => {
    if (!course) return;
    const shortName = course.name.split(' [')[0].split(' (')[0];
    const now = new Date();
    setCat(
      shortName.includes('공정') || shortName.includes('광학')
        ? '공정/장비실습'
        : '전공실험/프로젝트',
    );
    setDate(`${now.getFullYear()}-${now.getMonth() + 1 <= 6 ? '1' : '2'}`);
    setTitle(`[${shortName}] 핵심 실험·프로젝트 기록`);
    setDetail('');
    setTools([]);
  }, [course]);

  if (!course) return null;

  const shortName = course.name.split(' [')[0].split(' (')[0];
  const lint = lintEngineeringText(`${title} ${detail}`, tools);

  const handleSave = (goToStar: boolean) => {
    if (!title.trim()) {
      showNotice('경험/실습 제목을 입력해 주세요.', 'warning');
      return;
    }
    const mergedDetail = [
      tools.length ? `[사용 툴: ${tools.join(', ')}]` : '',
      detail.trim(),
    ]
      .filter(Boolean)
      .join(' ');
    const created = addArchiveItem({
      category: cat,
      date: date.trim() || '이수완료',
      title: title.trim(),
      detail: mergedDetail,
      tools,
      sourceCourseId: course.id,
    });
    setCaptureCourseId(null);
    if (goToStar) {
      setActiveTab('ai');
      setAiMode('star');
      setStarSelectedArchiveId(String(created.id));
    } else {
      showNotice('홈 스펙 아카이브에 저장했습니다. (AI · STAR · 1-Page CV 반영)', 'success');
    }
  };

  return (
    <Dialog
      isOpen={Boolean(course)}
      onOpenChange={(open) => !open && setCaptureCourseId(null)}
      width={600}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name="fileText" size={16} />
              </span>
            }
            title="과목 실습 · 프로젝트 기록"
            subtitle={`${shortName} (${getEffectiveSem(course, simConfig)} · 성적 ${grades[course.id] || '이수'})`}
            onOpenChange={(open) => !open && setCaptureCourseId(null)}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <div className="os-grid-2">
                <Selector
                  label="포트폴리오 분류"
                  value={cat}
                  onChange={(v) => v && setCat(v)}
                  options={[
                    {value: '전공실험/프로젝트', label: '전공실험/프로젝트'},
                    {value: '공정/장비실습', label: '공정/장비실습'},
                    {value: '학부연구생/인턴', label: '학부연구생/인턴'},
                    {value: '공모전/대외활동', label: '공모전/대외활동'},
                  ]}
                />
                <TextInput
                  label="이수 시기"
                  value={date}
                  onChange={setDate}
                  placeholder="예: 2027-1"
                />
              </div>

              <TextInput
                label="경험 · 실습 제목 *"
                value={title}
                onChange={setTitle}
                placeholder="예: 전기회로실험 OP-Amp 필터 노이즈 분석"
              />

              <VStack gap={1.5}>
                <Text type="label" weight="bold" size="sm">
                  사용 계측기 · 실무 툴 (1-Page CV · 정량도 자동 반영)
                </Text>
                <HStack gap={2} wrap="wrap">
                  {COURSE_CAPTURE_TOOLS.map((t) => (
                    <CheckboxInput
                      key={t}
                      size="sm"
                      label={t}
                      value={tools.includes(t)}
                      onChange={(checked) =>
                        setTools((prev) =>
                          checked ? [...prev, t] : prev.filter((item) => item !== t),
                        )
                      }
                    />
                  ))}
                </HStack>
              </VStack>

              <TextArea
                label="핵심 문제 · 검증 행동 · 정량 결과 (1~2줄)"
                value={detail}
                onChange={setDetail}
                rows={3}
                placeholder="예: 오실로스코프로 출력 리플 파형을 역추적해 접지 불량 규명, 오차 5% 이내 확보"
              />

              <Banner
                status={lint.score >= 70 ? 'success' : lint.score >= 45 ? 'info' : 'warning'}
                title={`엔지니어링 정량도 ${lint.score}/100 · 수치 ${lint.hasMetric ? '충족' : '미포함'} · 툴 ${lint.hasTool ? '충족' : '미포함'} · 인과 ${lint.hasCause ? '충족' : '미포함'}`}
              >
                <Text type="supporting" size="sm">
                  {lint.tips.length
                    ? lint.tips.join(' / ')
                    : '수치·툴·원인분석이 모두 담긴 포트폴리오 문장입니다.'}
                </Text>
              </Banner>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="아카이브에 저장"
                icon={<Icon name="check" size={14} />}
                variant="primary"
                onClick={() => handleSave(false)}
              />
              <Button
                label="저장 후 STAR 변환"
                endContent={<Icon name="arrowUpRight" size={14} />}
                onClick={() => handleSave(true)}
              />
              <Button label="닫기" variant="ghost" onClick={() => setCaptureCourseId(null)} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function CourseCaptureModal() {
  const {captureCourseId} = useUiState();
  if (!captureCourseId) return null;
  return <CourseCaptureModalContent captureCourseId={captureCourseId} />;
}
