import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {getRelevantCoursesForLab} from '../../core/academicEngine';
import {copyToClipboard} from '../../core/utils';
import {SEJONG_LABS} from '../../data/labs_29';
import {
  useAcademicState,
  useFeedState,
  usePortfolioState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import {Icon} from '../ui/Icon';

function LabMailModalContent({mailModalLabId}: {mailModalLabId: string}) {
  const {setMailModalLabId, triggerPrintCv, showNotice} = useUiActions();
  const {profile} = useFeedState();
  const {academicStats, allCourses, grades, simConfig} = useAcademicState();
  const {archive} = usePortfolioState();

  const lab = SEJONG_LABS.find((l) => l.id === mailModalLabId) || null;
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    if (!lab) return;
    const gpaText =
      academicStats.overallGpa > 0
        ? academicStats.overallGpa.toFixed(2)
        : profile.gpa || '3.50';
    const relCourses = getRelevantCoursesForLab(lab, allCourses, grades, simConfig, 6);

    const courseLine = relCourses.length
      ? relCourses.map((c) => `${c.name}(${c.grade})`).join(', ')
      : academicStats.takenCourses.length
        ? academicStats.takenCourses.slice(0, 6).join(', ')
        : '기초전자물리, 전기회로, 전기회로실험 등 전공 핵심 교과목';
    const archiveLine = archive.length
      ? archive
          .slice(0, 2)
          .map((a) => `- [${a.date}] ${a.title}${a.detail ? ` (${a.detail})` : ''}`)
          .join('\n')
      : '- 전공 실험 및 반도체·하드웨어 실습 역량을 꾸준히 정리하며 실무 경험을 쌓고 있습니다.';

    setSubject(`[학부연구생/연구실인턴십 문의] ${profile.major} ${profile.grade}학년 OOO입니다.`);
    setBody(
      `안녕하세요, ${lab.prof}님.\n${profile.major}에 재학 중인 ${profile.grade}학년 OOO(학번: XXXXXXXX)입니다.\n\n평소 ${lab.targetJobs} 분야를 목표로 진로를 탐색·설계하던 중, 교수님 연구실의 "${lab.research}" 연구 분야에 관심을 갖게 되어 학부연구생(또는 연구실 인턴십) 참여 가능 여부를 여쭙고자 메일 드립니다.\n\n[간단한 제 이수 및 활동 현황]\n- 학년 / 평점: ${profile.grade}학년 / ${gpaText} (4.5 만점)\n- 관련 이수(예정) 전공 과목: ${courseLine}\n- 관련 경험/활동:\n${archiveLine}\n\n바쁘시겠지만 교수님께서 가능하신 시간에 짧게 면담 기회를 주시면 감사하겠습니다.\n(※ 성적증명서 및 1-Page 지원 요약서(CV)를 함께 첨부드립니다.)\n\n긴 글 읽어주셔서 감사합니다.\nOOO 드림\n연락처: 010-XXXX-XXXX`,
    );
  }, [lab, academicStats, profile, allCourses, grades, simConfig, archive]);

  if (!lab) return null;

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && setMailModalLabId(null)}
      width={620}
      maxHeight="min(90dvh, 840px)"
      purpose="form"
      padding={4}
    >
      <Layout
        header={
          <DialogHeader
            startContent={
              <span className="os-modal-title-icon">
                <Icon name="mail" size={16} />
              </span>
            }
            title={`${lab.prof}님 인턴십 컨택 메일 초안`}
            subtitle={profile.grade === '2' ? '2학년 2학기 말(11~12월) 컨택 권장' : `${lab.track} · ${lab.office}`}
            onOpenChange={(open) => !open && setMailModalLabId(null)}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={3}>
              <TextInput label="받는 사람" value={lab.email} isReadOnly />
              <TextInput label="메일 제목" value={subject} onChange={setSubject} />
              <TextArea label="메일 본문" value={body} onChange={setBody} rows={10} />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="제목+본문 복사"
                icon={<Icon name="copy" size={14} />}
                variant="primary"
                onClick={async () => {
                  const ok = await copyToClipboard(
                    `받는 사람: ${lab.email}\n제목: ${subject}\n\n${body}`,
                  );
                  showNotice(
                    ok ? '컨택 메일을 클립보드에 복사했습니다.' : '복사에 실패했습니다.',
                    ok ? 'success' : 'error',
                  );
                }}
              />
              <Button
                label="1-Page CV PDF"
                icon={<Icon name="printer" size={14} />}
                onClick={() => triggerPrintCv(lab.id)}
              />
              <Button
                label="메일 앱"
                icon={<Icon name="externalLink" size={14} />}
                onClick={() => {
                  window.location.href = `mailto:${encodeURIComponent(lab.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                }}
              />
              <Button label="닫기" variant="ghost" onClick={() => setMailModalLabId(null)} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function LabMailModal() {
  const {mailModalLabId} = useUiState();
  if (!mailModalLabId) return null;
  return <LabMailModalContent mailModalLabId={mailModalLabId} />;
}
