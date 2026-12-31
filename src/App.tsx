import {Suspense, lazy} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Theme} from '@astryxdesign/core/theme';
import {VStack} from '@astryxdesign/core/VStack';
import {AppHeader} from './components/AppHeader';
import {CommandPalette} from './components/CommandPalette';
import {BackupDiffModal} from './components/modals/BackupDiffModal';
import {CalendarModal} from './components/modals/CalendarModal';
import {CourseCaptureModal} from './components/modals/CourseCaptureModal';
import {LabMailModal} from './components/modals/LabMailModal';
import {ProfileModal} from './components/modals/ProfileModal';
import {SnapshotRollbackModal} from './components/modals/SnapshotRollbackModal';
import {StarEditModal} from './components/modals/StarEditModal';
import {TrackModal} from './components/modals/TrackModal';
import {PrintSheet} from './components/PrintSheet';
import {CareerOsProvider, useUiActions, useUiState} from './state/CareerOsContext';
import {careerOsTheme} from './theme/career-os';
import type {MainTabId} from './types/domain';

const ActivityClipperModal = lazy(() =>
  import('./features/activity/ActivityClipperModal').then((m) => ({
    default: m.ActivityClipperModal,
  })),
);
const CloudSyncModal = lazy(() =>
  import('./components/modals/CloudSyncModal').then((m) => ({
    default: m.CloudSyncModal,
  })),
);

const HomeTab = lazy(() =>
  import('./features/home/HomeTab').then((m) => ({default: m.HomeTab})),
);
const ExploreTab = lazy(() =>
  import('./features/explore/ExploreTab').then((m) => ({default: m.ExploreTab})),
);
const AcademyTab = lazy(() =>
  import('./features/academy/AcademyTab').then((m) => ({default: m.AcademyTab})),
);
const ActivityTab = lazy(() =>
  import('./features/activity/ActivityTab').then((m) => ({default: m.ActivityTab})),
);
const AiStudioTab = lazy(() =>
  import('./features/ai/AiStudioTab').then((m) => ({default: m.AiStudioTab})),
);

function AppContent() {
  const {activeTab, colorMode, notice, isClipperModalOpen, isCloudSyncModalOpen} = useUiState();
  const {setActiveTab} = useUiActions();

  return (
    <Theme theme={careerOsTheme} mode={colorMode}>
      <div className="os-app-root">
        <AppHeader />
        <main className="os-shell-container">
          <VStack gap={4}>
            <nav className="os-main-tabs-card" aria-label="주 메뉴">
              <TabList
                value={activeTab}
                onChange={(val) => setActiveTab(val as MainTabId)}
                size="md"
              >
                <Tab value="os" label="🏠 홈 · 할 일/일정" />
                <Tab value="explore" label="🧭 진로 · 기업 · 연구실" />
                <Tab value="academy" label="🎓 학사 · 시간표" />
                <Tab value="activity" label="📢 공고 · 지원관리" />
                <Tab value="ai" label="🤖 AI 스튜디오 · STAR" />
              </TabList>
            </nav>

            {notice && (
              <div className="os-no-print">
                <Banner status={notice.tone} title={notice.message} />
              </div>
            )}

            <Suspense
              fallback={
                <Card padding={6}>
                  <VStack align="center" justify="center" gap={2} padding={4}>
                    <Spinner size="md" label="화면을 불러오는 중..." aria-label="탭 로딩 중" />
                  </VStack>
                </Card>
              }
            >
              {activeTab === 'os' && <HomeTab />}
              {activeTab === 'explore' && <ExploreTab />}
              {activeTab === 'academy' && <AcademyTab />}
              {activeTab === 'activity' && <ActivityTab />}
              {activeTab === 'ai' && <AiStudioTab />}
            </Suspense>
          </VStack>
        </main>

        {/* Global Command Palette & Modals */}
        <CommandPalette />
        <SnapshotRollbackModal />
        {isClipperModalOpen && (
          <Suspense fallback={null}>
            <ActivityClipperModal />
          </Suspense>
        )}
        {isCloudSyncModalOpen && (
          <Suspense fallback={null}>
            <CloudSyncModal />
          </Suspense>
        )}
        <ProfileModal />
        <BackupDiffModal />
        <CalendarModal />
        <LabMailModal />
        <TrackModal />
        <CourseCaptureModal />
        <StarEditModal />
      </div>

      {/* Dedicated A4 Print Sheet (Lab 1-Page CV / STAR Cheat Sheet) */}
      <PrintSheet />
    </Theme>
  );
}

export function App() {
  return (
    <CareerOsProvider>
      <AppContent />
    </CareerOsProvider>
  );
}

export default App;
