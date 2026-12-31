import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {safeUrl} from '../../core/utils';
import {VALUE_CHAIN_COMPANIES} from '../../data/careers';
import {
  CAREER_PLATFORM_PRESETS,
  SEJONG_ELIBRARY_GUIDE,
  SEJONG_OPIC_STRATEGY,
  buildCatchInterviewSearchUrl,
} from '../../utils/careerHubHelpers';

export function CareerLauncherBar() {
  const [selectedCatchCompany, setSelectedCatchCompany] = useState(
    VALUE_CHAIN_COMPANIES[0]?.company || 'ASML Korea',
  );
  const [isLibraryGuideOpen, setIsLibraryGuideOpen] = useState(false);

  const catchUrl = buildCatchInterviewSearchUrl(selectedCatchCompany);
  const libraryHref = safeUrl(SEJONG_ELIBRARY_GUIDE.libraryUrl);
  const opicHref = safeUrl(SEJONG_OPIC_STRATEGY.url);

  return (
    <div className="os-no-print">
      <Card padding={4} elevation="low">
        <Collapsible
          defaultIsOpen={false}
          trigger={
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text type="label" weight="bold" size="base">
                  🚀 폐쇄망 · 민간 취업 플랫폼 원클릭 런처 (9대 실전 도구)
                </Text>
                <Badge label="유드림 · 미래내일 · 링커리어 · 캐치 · JOBDA · 전자도서관" variant="purple" />
              </HStack>
              <Text type="supporting" color="secondary" size="sm">
                클릭해 펼치기 / 접기
              </Text>
            </HStack>
          }
        >
          <VStack gap={3} paddingBlockStart={3}>
            {/* 6 Direct Platform Presets */}
            <div className="os-grid-3">
              {CAREER_PLATFORM_PRESETS.map((p) => {
                const href = safeUrl(p.url);
                const secHref = p.secondaryUrl ? safeUrl(p.secondaryUrl) : '';
                return (
                  <Card key={p.id} padding={3} variant="muted">
                    <VStack gap={1.5}>
                      <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap">
                        <Text type="body" weight="bold" size="sm">
                          {p.name}
                        </Text>
                        <Badge label={p.badge} variant="info" />
                      </HStack>
                      <Text type="supporting" color="secondary" size="sm">
                        {p.desc}
                      </Text>
                      <HStack gap={1.5} wrap="wrap">
                        {href && (
                          <Button
                            label="바로가기 ↗"
                            size="sm"
                            variant="primary"
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        )}
                        {secHref && p.secondaryLabel && (
                          <Button
                            label={p.secondaryLabel}
                            size="sm"
                            href={secHref}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        )}
                      </HStack>
                    </VStack>
                  </Card>
                );
              })}
            </div>

            {/* 3 Strategic Specialty Tools: Catch 28-company selector, e-Library Guide, OPIc Discount */}
            <div className="os-grid-3">
              {/* Catch Interview Reviews with 28-Company Dropdown */}
              <Card padding={3} variant="muted">
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap">
                    <Text type="body" weight="bold" size="sm">
                      💬 캐치(CATCH) 면접후기
                    </Text>
                    <Badge label="타겟 28사 프리셋" variant="purple" />
                  </HStack>
                  <Selector
                    label="타겟 28사 선택"
                    isLabelHidden
                    size="sm"
                    hasSearch
                    value={selectedCatchCompany}
                    onChange={(v) => v && setSelectedCatchCompany(v)}
                    options={VALUE_CHAIN_COMPANIES.map((c) => ({
                      value: c.company,
                      label: `${c.company} (${c.stage})`,
                    }))}
                  />
                  <Button
                    label="캐치 면접후기 열기 ↗"
                    size="sm"
                    variant="primary"
                    href={catchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                </VStack>
              </Card>

              {/* Sejong e-Library Free Aptitude Test Guide */}
              <Card padding={3} variant="muted">
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap">
                    <Text type="body" weight="bold" size="sm">
                      📖 세종대 전자도서관 무료 인적성
                    </Text>
                    <Badge label="GSAT·HMAT 0원" variant="success" />
                  </HStack>
                  <Text type="supporting" color="secondary" size="sm">
                    알라딘·교보문고 구독형 전자도서관 앱으로 GSAT·HMAT·NCS 문제집 무료 대여
                  </Text>
                  <HStack gap={1.5} wrap="wrap">
                    <Button
                      label="3단계 가이드 보기"
                      size="sm"
                      variant="primary"
                      onClick={() => setIsLibraryGuideOpen(true)}
                    />
                    {libraryHref && (
                      <Button
                        label="학술정보원 ↗"
                        size="sm"
                        href={libraryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    )}
                  </HStack>
                </VStack>
              </Card>

              {/* Sejong Affiliate OPIc / TOEIC Speaking Strategy */}
              <Card padding={3} variant="muted">
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap">
                    <Text type="body" weight="bold" size="sm">
                      🗣️ 세종대 제휴 OPIc / 토스 할인
                    </Text>
                    <Badge label="약 15% 할인" variant="teal" />
                  </HStack>
                  <div className="os-chip-row">
                    <Badge label="2027: 졸업인증 영구 인정" variant="success" />
                    <Badge label="2028 하반기: 공채용 갱신" variant="purple" />
                  </div>
                  <Text type="supporting" color="secondary" size="sm">
                    {SEJONG_OPIC_STRATEGY.discountTip}
                  </Text>
                  {opicHref && (
                    <Button
                      label="OPIc 접수처 ↗"
                      size="sm"
                      href={opicHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  )}
                </VStack>
              </Card>
            </div>
          </VStack>
        </Collapsible>
      </Card>

      {/* Free Aptitude Test 3-Step Guide Dialog */}
      {isLibraryGuideOpen && (
        <Dialog
          isOpen={isLibraryGuideOpen}
          onOpenChange={setIsLibraryGuideOpen}
          width={560}
          maxHeight="min(90dvh, 840px)"
          purpose="info"
          padding={4}
        >
          <Layout
            header={
              <DialogHeader
                title={`📖 ${SEJONG_ELIBRARY_GUIDE.title}`}
                subtitle="종이 문제집 구매 없이 방학 중 인적성·어학 선행 연습 루틴"
                onOpenChange={setIsLibraryGuideOpen}
                hasDivider
              />
            }
            content={
              <LayoutContent>
                <VStack gap={3}>
                  <Banner status="success" title="재학생 무료 구독형 전자책 활용 3단계">
                    <VStack gap={1.5}>
                      {SEJONG_ELIBRARY_GUIDE.steps.map((step) => (
                        <Text key={step} type="body" size="sm">
                          {step}
                        </Text>
                      ))}
                    </VStack>
                  </Banner>
                  <Text type="supporting" color="secondary" size="sm">
                    ※ 대출 가능 권수가 소진된 인기 서적은 교보문고·알라딘 양쪽 구독형 도서관에서 교차 검색하면 바로 대여할 수 있습니다.
                  </Text>
                </VStack>
              </LayoutContent>
            }
            footer={
              <LayoutFooter hasDivider>
                <HStack hAlign="end" gap={2} wrap="wrap">
                  {libraryHref && (
                    <Button
                      label="세종대 학술정보원 열기 ↗"
                      variant="primary"
                      href={libraryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  )}
                  <Button label="닫기" variant="ghost" onClick={() => setIsLibraryGuideOpen(false)} />
                </HStack>
              </LayoutFooter>
            }
          />
        </Dialog>
      )}
    </div>
  );
}
