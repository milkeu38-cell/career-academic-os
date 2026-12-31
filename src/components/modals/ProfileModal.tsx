import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {
  useFeedActions,
  useFeedState,
  useUiActions,
  useUiState,
} from '../../state/CareerOsContext';
import type {CodingLevel, EnglishLevel, GradeYear, MathLevel, WorkStyle} from '../../types/domain';
import {Icon} from '../ui/Icon';

const EXP_OPTIONS = [
  {value: 'fab', label: '반도체 공정실습'},
  {value: 'hw', label: '계측기/회로 실습'},
  {value: 'lab', label: '학부연구생/인턴십'},
  {value: 'cert', label: 'ADsP / 품질·전기기사'},
  {value: 'intern', label: '현장실습 / 인턴'},
];

function ProfileModalContent() {
  const {setIsProfileOpen, navigateTo, showNotice} = useUiActions();
  const {profile} = useFeedState();
  const {updateProfile} = useFeedActions();

  const toggleExp = (expVal: string, checked: boolean) => {
    const next = checked
      ? [...new Set([...profile.exps, expVal])]
      : profile.exps.filter((x) => x !== expVal);
    updateProfile({exps: next});
  };

  return (
    <Dialog
      isOpen
      onOpenChange={setIsProfileOpen}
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
                <Icon name="sliders" size={16} />
              </span>
            }
            title="내 프로필 · 3축 성향 설정"
            subtitle="모든 변경사항은 즉시 저장되며 직무·공고 추천에 반영됩니다."
            onOpenChange={setIsProfileOpen}
            hasDivider
          />
        }
        content={
          <LayoutContent>
            <VStack gap={4}>
              <div className="os-grid-2">
                <TextInput
                  label="전공 / 과정"
                  value={profile.major}
                  onChange={(val) => updateProfile({major: val})}
                  placeholder="전공/학년 입력"
                />
                <TextInput
                  label="현재(목표) 학점 (4.5 만점)"
                  type="text"
                  inputMode="decimal"
                  value={profile.gpa}
                  onChange={(val) => updateProfile({gpa: val})}
                  placeholder="3.50"
                />
                <Selector
                  label="1. 코딩(프로그래밍) 적성"
                  value={profile.codingPref}
                  onChange={(val) => val && updateProfile({codingPref: val as CodingLevel})}
                  options={[
                    {value: 'low', label: '비선호 — C/SW 코딩 최소화'},
                    {value: 'mid', label: '보통 — 파이썬/데이터 기초 가능'},
                    {value: 'high', label: '선호 — C/C++·소프트웨어 개발'},
                  ]}
                />
                <Selector
                  label="2. 수학·수식 부담도"
                  value={profile.mathPref}
                  onChange={(val) => val && updateProfile({mathPref: val as MathLevel})}
                  options={[
                    {value: 'low', label: '최소화 선호 — 소통·개념·실무형'},
                    {value: 'mid', label: '보통 — 기초 회로·통계 수준 무난'},
                    {value: 'high', label: '심화 선호 — 전자기·물리·수식 중심'},
                  ]}
                />
                <Selector
                  label="3. 선호 업무 환경"
                  value={profile.workStyle}
                  onChange={(val) => val && updateProfile({workStyle: val as WorkStyle})}
                  options={[
                    {value: 'people', label: '소통·기획·영업·품질·조율 중심'},
                    {value: 'field', label: '현장·장비·실물 중심 직무'},
                    {value: 'desk', label: '사무실 설계·코딩·분석 중심'},
                  ]}
                />
                <Selector
                  label="영어 회화 (OPIc / 토익스피킹)"
                  value={profile.english}
                  onChange={(val) => val && updateProfile({english: val as EnglishLevel})}
                  options={[
                    {value: 'none', label: '아직 없음 (취득 예정)'},
                    {value: 'im', label: 'IM2 ~ IM3 수준'},
                    {value: 'ih', label: 'IH / AL 이상 (강점)'},
                  ]}
                />
              </div>

              <Selector
                label="현재 학년 (UI 단계 최적화)"
                value={profile.grade}
                onChange={(val) => val && updateProfile({grade: val as GradeYear})}
                options={[
                  {value: '2', label: '2학년 (2027 · 전공 입문 · 직무 소거법)'},
                  {value: '3', label: '3학년 (2028 · 실습 · 연구생 · 어학)'},
                  {value: '4', label: '4학년 (2029 · 캡스톤 · 기사 · 공채)'},
                ]}
              />

              <VStack gap={2}>
                <Text type="label" weight="bold" size="sm">
                  보유 핵심 스펙 (적합도 · 5축 레이더 실시간 시뮬레이션)
                </Text>
                <HStack gap={3} wrap="wrap">
                  {EXP_OPTIONS.map((opt) => (
                    <CheckboxInput
                      key={opt.value}
                      label={opt.label}
                      value={profile.exps.includes(opt.value)}
                      onChange={(checked) => toggleExp(opt.value, checked)}
                    />
                  ))}
                </HStack>
              </VStack>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end" wrap="wrap">
              <Button
                label="저장 후 맞춤 직무 보기"
                icon={<Icon name="target" size={14} />}
                variant="primary"
                onClick={() => {
                  setIsProfileOpen(false);
                  navigateTo('explore', 'diag');
                  showNotice('프로필이 반영되어 맞춤 직무 TOP 5가 재계산되었습니다.', 'success');
                }}
              />
              <Button label="닫기" variant="ghost" onClick={() => setIsProfileOpen(false)} />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

export function ProfileModal() {
  const {isProfileOpen} = useUiState();
  if (!isProfileOpen) return null;
  return <ProfileModalContent />;
}
