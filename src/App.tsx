import {Suspense, lazy} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Theme} from '@astryxdesign/core/theme';
import {VStack} from '@astryxdesign/core/VStack';
import {AppShell} from './components/AppShell';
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
import {CareerOsProvider, useUiState} from './state/CareerOsContext';
import {careerOsTheme} from './theme/career-os';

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

  const astryxMode = colorMode === 'light' ? 'light' : 'dark';

  return (
    <Theme theme={careerOsTheme} mode={astryxMode}>
      <div className="os-app-root" data-theme={colorMode}>
        <AppShell>
          <div style={{display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0}}>
            {notice && (
              <div className="os-no-print">
                <Banner status={notice.tone} title={notice.message} />
              </div>
            )}

            <Suspense
              fallback={
                <Card padding={4}>
                  <VStack align="center" justify="center" gap={2} padding={3}>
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
          </div>
        </AppShell>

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
