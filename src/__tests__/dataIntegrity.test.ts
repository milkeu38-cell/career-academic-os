import {describe, expect, it} from 'vitest';
import {
  COMPANY_COMPARE,
  EXPLORE_TRACKS_2ND,
  JOBS,
  VALUE_CHAIN_COMPANIES,
} from '../data/careers';
import {
  COURSES_25,
  GRAD_RULES_ABEEK_25,
  GRAD_RULES_ACADEMIC_25,
} from '../data/curriculum_25';
import {SEJONG_LABS} from '../data/labs_29';

function assertUniqueIds(items: Array<{id: string}>, label: string): void {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  items.forEach((item) => {
    if (seen.has(item.id)) duplicates.push(item.id);
    seen.add(item.id);
  });
  expect(duplicates, `${label} duplicate IDs`).toEqual([]);
}

describe('Dataset Integrity & Immutable Rules', () => {
  it('enforces exact fixed official Sejong datasets and lossless lower bounds for expandable career datasets', () => {
    // Fixed official Sejong University datasets
    expect(COURSES_25).toHaveLength(98);
    expect(SEJONG_LABS).toHaveLength(29);
    expect(EXPLORE_TRACKS_2ND).toHaveLength(6);
    expect(COMPANY_COMPARE).toHaveLength(10);

    // Expandable industry datasets (lossless lower bounds; no artificial upper cap)
    expect(JOBS.length).toBeGreaterThanOrEqual(40);
    expect(VALUE_CHAIN_COMPANIES.length).toBeGreaterThanOrEqual(28);
  });

  it('includes 2027-2030 supercycle growth companies and roles without losing legacy entries', () => {
    const companyNames = VALUE_CHAIN_COMPANIES.map((c) => c.company);
    expect(companyNames).toContain('효성중공업');
    expect(companyNames).toContain('일진전기');
    expect(companyNames).toContain('삼성전기');
    expect(companyNames).toContain('한화세미텍');
    expect(companyNames).toContain('HD현대일렉트릭');
    expect(companyNames).toContain('LS일렉트릭');

    const jobIds = JOBS.map((j) => j.id);
    expect(jobIds).toContain('hw-cert-cra');
    expect(jobIds).toContain('power-idc-tse');
    expect(jobIds).toContain('tse');
    expect(jobIds).toContain('fae');
    expect(jobIds).toContain('biz-cqe');
  });

  it('has zero duplicate IDs across all domain datasets', () => {
    assertUniqueIds(COURSES_25, 'COURSES_25');
    assertUniqueIds(SEJONG_LABS, 'SEJONG_LABS');
    assertUniqueIds(JOBS, 'JOBS');
    assertUniqueIds(VALUE_CHAIN_COMPANIES, 'VALUE_CHAIN_COMPANIES');
    assertUniqueIds(EXPLORE_TRACKS_2ND, 'EXPLORE_TRACKS_2ND');
    assertUniqueIds(COMPANY_COMPARE, 'COMPANY_COMPARE');
  });

  it('preserves immutable Sejong Academic and ABEEK rule constants', () => {
    expect(GRAD_RULES_ACADEMIC_25).toMatchObject({
      total: 130,
      libTotal: 31,
      majorBasic: 15,
      majorReq: 33,
      majorElec: 39,
    });
    expect(GRAD_RULES_ABEEK_25).toMatchObject({
      ge: 14,
      msc: 27,
      major: 45,
      genArea: 24,
      design: 9,
      labCount: 1,
    });
  });
});
