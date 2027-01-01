import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Icon} from '../../components/ui/Icon';
import {PopoverMenu} from '../../components/ui/Primitives';
import {safeUrl} from '../../core/utils';
import {VALUE_CHAIN_COMPANIES} from '../../data/careers';
import {
  CAREER_PLATFORM_PRESETS,
  SEJONG_ELIBRARY_GUIDE,
  SEJONG_OPIC_STRATEGY,
  buildCatchInterviewSearchUrl,
} from '../../utils/careerHubHelpers';

/**
 * Tab 4 External Platform Launcher Popover (9 platforms + Catch 28 selector + e-Library 3-step guide + OPIc discount).
 */
export function CareerLauncherBar() {
  const [selectedCatchCompany, setSelectedCatchCompany] = useState(
    VALUE_CHAIN_COMPANIES[0]?.company || 'ASML Korea',
  );
  const [isLibraryGuideOpen, setIsLibraryGuideOpen] = useState(false);

  const catchUrl = buildCatchInterviewSearchUrl(selectedCatchCompany);
  const libraryHref = safeUrl(SEJONG_ELIBRARY_GUIDE.libraryUrl);
  const opicHref = safeUrl(SEJONG_OPIC_STRATEGY.url);

  return (
    <>
      <PopoverMenu
        ariaLabel="외부 취업 플랫폼 런처"
        align="end"
        width={450}
        trigger={({toggle, isOpen, triggerId, menuId}) => (
          <button
            id={triggerId}
            type="button"
            className={`os-btn is-xs${isOpen ? ' is-active' : ''}`}
            aria-expanded={isOpen}
            aria-controls={menuId}
            onClick={toggle}
          >
            <Icon name="externalLink" size={12} />
            <span>외부 런처</span>
            <Icon name="chevronDown" size={12} />
          </button>
        )}
      >
        {({close}) => (
          <div style={{padding: '8px', display: 'flex', flexDirection: 'column', gap: '10px'}}>
            {/* 2-Column 6 Direct Platform Presets */}
            <div className="os-launcher-grid">
              {CAREER_PLATFORM_PRESETS.map((p) => {
                const href = safeUrl(p.url);
                const secHref = p.secondaryUrl ? safeUrl(p.secondaryUrl) : '';
                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '8px 9px',
                      borderRadius: 'var(--os-r-sm)',
                      border: '1px solid var(--os-border-hairline)',
                      background: 'var(--os-bg-surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      minWidth: 0,
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px'}}>
                      <a
                        href={href || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: 'var(--os-ink-primary)',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <span>{p.name}</span>
                        <Icon name="externalLink" size={11} />
                      </a>
                      <span className="os-meta-line">{p.badge}</span>
                    </div>
                    <span className="os-meta-line" title={p.desc}>
                      {p.desc}
                    </span>
                    {secHref && p.secondaryLabel && (
                      <a
                        href={secHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="os-ext-link"
                        style={{alignSelf: 'flex-start', padding: '0 2px', fontSize: '0.72rem'}}
                      >
                        <span>{p.secondaryLabel}</span>
                        <Icon name="externalLink" size={10} />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Catch 28-Company Selector */}
            <div
              style={{
                borderTop: '1px solid var(--os-border-hairline)',
                paddingTop: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <span style={{fontSize: '0.74rem', fontWeight: 600, color: 'var(--os-ink-secondary)'}}>
                캐치(CATCH) 타겟 {VALUE_CHAIN_COMPANIES.length}사 면접후기
              </span>
              <div style={{display: 'flex', gap: '6px', alignItems: 'center'}}>
                <select
                  className="os-select-xs"
                  style={{flex: 1, minWidth: 0}}
                  aria-label="캐치 타겟 기업 선택"
                  value={selectedCatchCompany}
                  onChange={(e) => setSelectedCatchCompany(e.target.value)}
                >
                  {VALUE_CHAIN_COMPANIES.map((c) => (
                    <option key={c.id} value={c.company}>
                      {c.company} ({c.stage})
                    </option>
                  ))}
                </select>
                <a
                  href={catchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="os-btn is-xs is-primary"
                >
                  <span>후기 열기</span>
                  <Icon name="externalLink" size={11} />
                </a>
              </div>
            </div>

            {/* Sejong e-Library 3-Step & Affiliate OPIc Discount */}
            <div
              className="os-launcher-grid"
              style={{borderTop: '1px solid var(--os-border-hairline)', paddingTop: '8px'}}
            >
              <div
                style={{
                  padding: '8px 9px',
                  borderRadius: 'var(--os-r-sm)',
                  border: '1px solid var(--os-border-hairline)',
                  background: 'var(--os-bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                }}
              >
                <span style={{fontSize: '0.78rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                  세종 전자도서관 무료 인적성
                </span>
                <span className="os-meta-line">GSAT · HMAT · NCS 무료 대여</span>
                <div style={{display: 'flex', gap: '5px', marginTop: '2px'}}>
                  <button
                    type="button"
                    className="os-btn is-xs is-primary"
                    onClick={() => {
                      close();
                      setIsLibraryGuideOpen(true);
                    }}
                  >
                    3-Step 가이드
                  </button>
                  {libraryHref && (
                    <a
                      href={libraryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="os-btn is-xs"
                    >
                      학술정보원
                    </a>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: '8px 9px',
                  borderRadius: 'var(--os-r-sm)',
                  border: '1px solid var(--os-border-hairline)',
                  background: 'var(--os-bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                }}
              >
                <span style={{fontSize: '0.78rem', fontWeight: 600, color: 'var(--os-ink-primary)'}}>
                  세종 제휴 OPIc / 토스 할인
                </span>
                <span className="os-meta-line">대학연합 약 15% 할인 · 2027 졸업인증</span>
                {opicHref && (
                  <a
                    href={opicHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="os-btn is-xs"
                    style={{alignSelf: 'flex-start', marginTop: '2px'}}
                  >
                    <span>OPIc 접수처</span>
                    <Icon name="externalLink" size={11} />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </PopoverMenu>

      {/* Sejong e-Library 3-Step Guide Dialog */}
      {isLibraryGuideOpen && (
        <Dialog
          isOpen={isLibraryGuideOpen}
          onOpenChange={setIsLibraryGuideOpen}
          width={540}
          maxHeight="min(90dvh, 840px)"
          purpose="info"
          padding={4}
        >
          <Layout
            header={
              <DialogHeader
                startContent={
                  <span className="os-modal-title-icon">
                    <Icon name="bookOpen" size={16} />
                  </span>
                }
                title={SEJONG_ELIBRARY_GUIDE.title}
                subtitle="재학생 구독형 전자책으로 인적성·어학 문제집 0원 대여"
                onOpenChange={setIsLibraryGuideOpen}
                hasDivider
              />
            }
            content={
              <LayoutContent>
                <VStack gap={3}>
                  <div className="os-prov-block" data-kind="consensus" style={{gap: '8px'}}>
                    <span className="os-prov-label">이용 절차 3단계</span>
                    {SEJONG_ELIBRARY_GUIDE.steps.map((step) => (
                      <Text key={step} type="body" size="sm">
                        {step}
                      </Text>
                    ))}
                  </div>
                  <Text type="supporting" color="secondary" size="sm">
                    대출 권수가 소진된 인기 서적은 교보문고·알라딘 양쪽 구독형 도서관에서 교차 검색하면 바로 대여할 수 있습니다.
                  </Text>
                </VStack>
              </LayoutContent>
            }
            footer={
              <LayoutFooter hasDivider>
                <HStack hAlign="end" gap={2} wrap="wrap">
                  {libraryHref && (
                    <Button
                      label="세종대 학술정보원 열기"
                      endContent={<Icon name="externalLink" size={13} />}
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
    </>
  );
}
