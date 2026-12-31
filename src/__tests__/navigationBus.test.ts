import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
  buildLegacyNavigateIntent,
  clearNavigationIntents,
  consumeNavigationIntent,
  peekNavigationIntent,
  publishNavigationIntent,
  subscribeNavigationIntent,
  type NavigationIntent,
} from '../utils/navigationBus';

describe('Cross-Tab Deep-Link Navigation Bus', () => {
  beforeEach(() => {
    clearNavigationIntents();
  });

  it('publishes intents to subscribers, isolates faulty listeners, and buffers for lazy-mounted tabs', () => {
    const received: NavigationIntent[] = [];
    const unsubBad = subscribeNavigationIntent(() => {
      throw new Error('listener boom');
    });
    const unsubGood = subscribeNavigationIntent((intent) => {
      received.push(intent);
    });

    const published = publishNavigationIntent({
      tab: 'academy',
      subTab: 'syllabus',
      entityType: 'syllabus',
      entityId: 'syl-42',
      syllabusCourseKey: 'course:m-21-elec',
      highlight: true,
    });

    expect(published.issuedAt).toBeTypeOf('number');
    expect(received).toHaveLength(1);
    expect(received[0].entityId).toBe('syl-42');

    // Pending buffer allows lazy-loaded tab to consume once mounted
    expect(peekNavigationIntent('academy')?.entityId).toBe('syl-42');
    const consumed = consumeNavigationIntent('academy');
    expect(consumed?.entityId).toBe('syl-42');
    expect(consumeNavigationIntent('academy')).toBeNull();

    unsubBad();
    unsubGood();
  });

  it('translates legacy navigateTo routes into typed NavigationIntents', () => {
    const rmIntent = buildLegacyNavigateIntent('roadmap');
    expect(rmIntent).toMatchObject({tab: 'os', subTab: 'roadmap'});

    const labIntent = buildLegacyNavigateIntent('academy', 'labs', {labSearch: '광학'});
    expect(labIntent).toMatchObject({
      tab: 'explore',
      subTab: 'labs',
      entityType: 'lab',
      searchQuery: '광학',
    });

    const actIntent = buildLegacyNavigateIntent('activity', '', {activitySearch: 'ASML'});
    expect(actIntent).toMatchObject({
      tab: 'activity',
      entityType: 'activity',
      searchQuery: 'ASML',
    });

    const courseIntent = buildLegacyNavigateIntent('academy', '', {courseFilter: 'lowmath'});
    expect(courseIntent).toMatchObject({
      tab: 'academy',
      subTab: 'courses',
      courseFilter: 'lowmath',
    });

    expect(buildLegacyNavigateIntent('')).toBeNull();
    expect(buildLegacyNavigateIntent('unknown-tab')).toBeNull();
  });

  it('stops delivering events after unsubscribe', () => {
    const spy = vi.fn();
    const unsub = subscribeNavigationIntent(spy);
    publishNavigationIntent({tab: 'explore', subTab: 'jobs', entityId: 'tse'});
    expect(spy).toHaveBeenCalledTimes(1);
    unsub();
    publishNavigationIntent({tab: 'activity', searchQuery: 'KANC'});
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
