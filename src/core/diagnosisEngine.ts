import {JOBS} from '../data/careers';
import {LAB_EXPLORE_MATCH_RULES} from '../data/labs_29';
import type {
  ActivityItem,
  Course,
  DiagnosedJob,
  ExploreTrack,
  ExploreVote,
  Job,
  JobCourseReadiness,
  Lab,
  StageFit,
  StarDraft,
  UserProfile,
} from '../types/domain';
import {isGradeEarned} from './academicEngine';
import {expandSubjectTokens} from './utils';

export const ACTIVITY_DOMAIN_TOKENS = [
  '반도체', '공정', '설비', '장비', '노광', '식각', '증착', '패키징', 'hbm', '테스트', 'ate',
  '광학', '레이저', '디스플레이', 'oled', '배터리', '이차전지', '전장', '신뢰성', 'emc', '전자파',
  'rf', '레이더', '방산', '계측', '오실로스코프', '회로', 'pcb', 'fse', 'fae', 'tse', '기술영업',
  '고객품질', 'cqe', '기술구매', 'scm', '규격', '인증', 'ktc', 'ktl', 'ips', '상품기획',
  '오픈팹', 'kanc', '세미콘', 'semicon', '품질', '수율', '불량', '생산기술', '양산', '클린룸',
  '전력', '통신', '안테나', '로봇', '자동제어',
];

export function getJobCourseReadiness(
  job: Job,
  allCourses: Course[],
  grades: Record<string, string>,
): JobCourseReadiness {
  if (!job?.subjects) return {total: 0, earned: [], planned: [], missing: []};
  const norm = (s: string) => String(s || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase();
  const aliasMap: Record<string, string> = {
    전자기1: '전자기학1',
    전자기2: '전자기학2',
    반도체공학: '고급물리전자',
  };
  const courseEntries = allCourses.map((c) => {
    const short = c.name.split(' [')[0].split(' (')[0];
    return {id: c.id, short, normName: norm(short), grade: grades[c.id] || ''};
  });
  const earned: string[] = [];
  const planned: string[] = [];
  const missing: string[] = [];
  const seenIds = new Set<string>();

  expandSubjectTokens(job.subjects).forEach((tok) => {
    const tNorm = norm(tok);
    const altNorm = norm(aliasMap[tok] || '');
    const found =
      courseEntries.find((ce) => ce.normName === tNorm || (altNorm && ce.normName === altNorm)) ||
      courseEntries.find((ce) => tNorm.length >= 3 && ce.normName.startsWith(tNorm));
    if (!found || seenIds.has(found.id)) return;
    seenIds.add(found.id);
    if (isGradeEarned(found.grade)) earned.push(found.short);
    else if (found.grade === 'PLAN') planned.push(found.short);
    else missing.push(found.short);
  });

  return {total: earned.length + planned.length + missing.length, earned, planned, missing};
}

export function runJobDiagnosis(
  profile: UserProfile,
  allCourses: Course[],
  grades: Record<string, string>,
  archiveCount: number,
): DiagnosedJob[] {
  const gpa = parseFloat(profile.gpa) || 3.5;
  const {codingPref, mathPref, workStyle, english, grade, exps = [], exploreVotes = {}} = profile;

  return JOBS.map((job) => {
    let score = 46;
    const reasons: string[] = [];
    const gaps: string[] = [];
    const dom = job.domain || 'hw_test';
    const mLvl = job.mathLevel || 'mid';

    if (codingPref === 'low') {
      if (job.codingLevel === 'low') {
        score += 20;
        reasons.push('코딩 부담 거의 없음');
      } else if (job.codingLevel === 'mid') {
        score -= 10;
        gaps.push('파이썬·데이터/툴 활용 역량 필요');
      } else {
        score -= 34;
        gaps.push(
          job.id.startsWith('ic-')
            ? 'Verilog·회로설계 코딩 비중 높음'
            : 'C/C++ 개발 핵심이라 비선호 시 부담',
        );
      }
    } else if (codingPref === 'mid') {
      if (job.codingLevel === 'mid') {
        score += 20;
        reasons.push('파이썬/툴 활용 강점 적합');
      } else if (job.codingLevel === 'low') {
        score += 14;
        reasons.push('데이터 역량을 현장·분석 강점으로 활용');
      } else {
        score -= 6;
        gaps.push('C/C++ 또는 HDL 심화 구현 보강 필요');
      }
    } else if (job.codingLevel === 'high') {
      score += 26;
      reasons.push('SW/설계 개발 역량 극대화');
    } else if (job.codingLevel === 'mid') {
      score += 16;
    }

    if (mathPref === 'low') {
      if (mLvl === 'low') {
        score += 20;
        reasons.push('수학·수식 부담 낮음');
      } else if (mLvl === 'mid') {
        score += 4;
      } else {
        score -= 22;
        gaps.push('전자기·반도체물리 등 수식 심화 비중이 높아 체감 난도 주의');
      }
      if (job.bizFit === 'high') {
        score += 9;
        reasons.push('문과형 소통·조율·문서 강점 활용');
      }
    } else if (mathPref === 'mid') {
      if (mLvl === 'mid' || mLvl === 'low') score += 10;
      else score -= 6;
    } else if (mLvl === 'high') {
      score += 18;
      reasons.push('전공 수학·물리 심화 역량 활용');
    }

    if (workStyle === job.workStyle) {
      score += 18;
      reasons.push(
        workStyle === 'people'
          ? '소통·기획·영업·조율 중심'
          : workStyle === 'field'
            ? '현장·실물·장비 중심'
            : '설계·개발·분석 환경',
      );
    }

    const grpVote: ExploreVote | undefined = job.exploreGroup
      ? exploreVotes[job.exploreGroup]
      : undefined;
    if (grpVote === 'like') {
      score += 14;
      reasons.push('❤️ 내 관심 직무군');
    } else if (grpVote === 'skip') {
      score -= 24;
    }

    if (gpa >= job.minGpa + 0.3) score += 5;
    else if (gpa < job.minGpa) {
      score -= 7;
      gaps.push(`안정적 서류 통과를 위해 학점 ${(job.minGpa + 0.1).toFixed(1)} 이상 목표`);
    }

    const needsHighEng =
      dom === 'fae' || job.id === 'semi-cs' || job.id === 'biz-cqe' || job.id === 'biz-scm';
    if (english === 'ih') {
      score += needsHighEng ? 9 : 4;
      reasons.push('우수한 영어 회화 보유');
    } else if (english === 'im' && dom === 'public') {
      score += 2;
    } else {
      gaps.push(
        needsHighEng
          ? '소통·외국계 직무 특성상 OPIc IH~AL 권장 (2027 졸업인증 → 2028말 공채 갱신)'
          : dom === 'public'
            ? '공기업·공공 직무는 토익 850+ 및 자격증 가점 필수'
            : '대기업 서류 방어용 OPIc IH / 토스 AL 권장',
      );
    }

    if (dom === 'semi_fab' && exps.includes('fab')) {
      score += 5;
      reasons.push('반도체 공정실습 보유');
    } else if (dom === 'semi_fab' && grade !== '2') {
      gaps.push('KANC·나노종합기술원·IDEC 공정실습 수료 권장');
    }
    if ((dom === 'hw_test' || dom === 'fae' || dom === 'semi_eq') && exps.includes('hw')) {
      score += 5;
      reasons.push('계측기/회로 실습 보유');
    }
    if ((dom === 'mfg' || dom === 'ict' || dom === 'public') && exps.includes('cert')) {
      score += 5;
      reasons.push('자격증 스펙 보유');
    }

    const cr = getJobCourseReadiness(job, allCourses, grades);
    if (cr.total > 0 && cr.earned.length > 0) {
      score += Math.min(4, Math.round((cr.earned.length / cr.total) * 4));
      reasons.push(`추천 과목 ${cr.earned.length}/${cr.total} 이수`);
    }
    if (exps.includes('intern')) {
      score += 6;
      reasons.push('현장실습/인턴 보유');
    } else if (exps.includes('lab')) {
      score += 4;
      reasons.push('학부연구생 경험 보유');
    } else if (dom !== 'public') {
      gaps.push(
        grade === '2'
          ? '2학년 방학 무료 실습(KANC/KSIA)·전시회 참관 후 3학년 연구실/인턴 진입'
          : '인턴·현장실습 또는 학부연구생 실무 검증 보강 필요',
      );
    }

    if (archiveCount >= 3) score += 2;
    return {...job, score: Math.max(15, Math.min(99, score)), reasons, gaps, cr};
  }).sort((a, b) => b.score - a.score);
}

export function getLabExploreMatch(
  lab: Lab,
  votes: Record<string, ExploreVote>,
  tracks: ExploreTrack[],
): string[] {
  const likedIds = Object.entries(votes)
    .filter(([, v]) => v === 'like')
    .map(([k]) => k);
  if (!likedIds.length) return [];
  const hay = `${lab.track} ${lab.research} ${lab.targetJobs} ${(lab.filterTags || []).join(' ')}`.toLowerCase();
  const trackMap = Object.fromEntries(
    tracks.map((t) => [t.id, t.title.replace(/^[^\s]+\s+/, '').split('·')[0].trim()]),
  );
  const matched: string[] = [];
  likedIds.forEach((tid) => {
    const kws = LAB_EXPLORE_MATCH_RULES[tid] || [];
    if (kws.some((kw) => hay.includes(kw))) matched.push(trackMap[tid] || tid);
  });
  return matched;
}

export function getJobLabKeyword(job: Job): string {
  const id = job.id || '';
  if (['disp-proc', 'disp-drv', 'med-hw', 'robot-hw'].includes(id)) return '광학';
  if (['semi-rnd', 'semi-process', 'semi-equip', 'semi-eval', 'semi-pkg', 'semi-test', 'semi-cs', 'ic-analog', 'gov-rd', 'biz-cqe'].includes(id)) return '소자';
  if (['ic-digital', 'ic-dv', 'ic-pd', 'embedded'].includes(id)) return 'SoC';
  if (['hw-test', 'hw-cert', 'def-rf', 'def-sys', 'hw-design', 'ce-hw', 'power-eq', 'power-pub', 'semi-infra'].includes(id)) return 'EMC';
  if (['telco-net', 'broadcast-tech', 'ict-sec', 'ict-infra'].includes(id)) return '통신';
  if (id === 'vision-ai') return '영상';
  if (id === 'fae' || id === 'tse') return '회로';
  return '';
}

export function isCareerActionableActivity(act?: ActivityItem | null): boolean {
  if (!act) return false;
  if (act.source_type !== 'school') return true;
  return /(채용|인턴|현장실습|취업|설명회|특강|공모전|경진대회|추천채용|연구실인턴십)/.test(
    act.title || '',
  );
}

export function inferStageFit(act: ActivityItem): StageFit {
  if (act.stage_fit === 'now_2nd' || act.stage_fit === 'future_jd' || act.stage_fit === 'school_notice') {
    return act.stage_fit;
  }
  const sType = act.source_type || 'official';
  const text = `${act.title || ''} ${act.summary || ''} ${act.source || ''} ${(act.tags || []).join(' ')}`.toLowerCase();
  if (sType === 'school') {
    if (
      (act.tags || []).includes('25핵심') ||
      /(공학인증|졸업|수강|폐강|증원|확약|포기서|설계교과목|연구실|안전교육)/.test(text)
    ) {
      return 'school_notice';
    }
    if (/(추천채용|신입사원|신입 채용|경력|정규직)/.test(text)) return 'future_jd';
    return 'school_notice';
  }
  if (sType === 'saramin') {
    return /(체험형|아카데미|교육생|직무체험|대학생)/.test(text) ? 'now_2nd' : 'future_jd';
  }
  if (
    /(오픈팹|공정실습|장비교육|교육생|수강생|단기강좌|아카데미|부트캠프|세미콘|semicon|박람회|전시회|사전등록|오픈캠퍼스|채용설명회|설명회|멘토링|현직자|특강|세미나|공모전|경진대회|서포터즈|직무체험|학부연구생|adsp|opic|idec|kanc|한국나노기술원|나노종합기술원|ksia|두드림|링커리어|고용24)/.test(
      text,
    )
  ) {
    return 'now_2nd';
  }
  return 'future_jd';
}

export function matchActivityToJob(
  act: ActivityItem,
  allCourses: Course[],
  grades: Record<string, string>,
): {job: Job; readiness: JobCourseReadiness} | null {
  if (!isCareerActionableActivity(act)) return null;
  const text = `${act.title || ''} ${act.summary || ''} ${act.source || ''} ${act.category || ''} ${(act.tags || []).join(' ')}`.toLowerCase();
  let bestJob: Job | null = null;
  let bestScore = 0;

  JOBS.forEach((job) => {
    let sc = 0;
    const comps = String(job.companies || '')
      .toLowerCase()
      .split(/[,()/\s·]+/)
      .filter((w) => w.length >= 2);
    comps.forEach((c) => {
      if (text.includes(c)) sc += 5;
    });
    const titleKws = `${job.category} ${job.title}`
      .toLowerCase()
      .split(/[\s,/·()\-]+/)
      .filter((w) => w.length >= 2 && !['엔지니어', '개발', '기술', '직무'].includes(w));
    titleKws.forEach((k) => {
      if (text.includes(k)) sc += 3;
    });
    ACTIVITY_DOMAIN_TOKENS.forEach((tok) => {
      if (
        text.includes(tok) &&
        `${job.category} ${job.title} ${job.summary} ${job.subjects}`.toLowerCase().includes(tok)
      ) {
        sc += 2;
      }
    });
    if (sc > bestScore) {
      bestScore = sc;
      bestJob = job;
    }
  });

  if (!bestJob || bestScore < 4) return null;
  return {job: bestJob, readiness: getJobCourseReadiness(bestJob, allCourses, grades)};
}

export function computePersonalFitMeta(
  act: ActivityItem,
  profile: UserProfile,
  bookmarkedLabs: Lab[],
  jobMatch: {job: Job; readiness: JobCourseReadiness} | null,
) {
  const baseScore = typeof act.match_score === 'number' ? act.match_score : 85;
  const text = `${act.title || ''} ${act.summary || ''} ${act.source || ''} ${act.category || ''} ${(act.tags || []).join(' ')}`.toLowerCase();
  const stage = inferStageFit(act);
  let delta = 0;
  const matchedLabs: string[] = [];
  const fitReasons: string[] = [];

  bookmarkedLabs.forEach((lab) => {
    const kws = `${lab.track} ${lab.research} ${lab.targetJobs}`
      .toLowerCase()
      .split(/[\s,/·()]+/)
      .filter((w) => w.length >= 2 && !['교수', '연구', '시스템', '분야', '설계', '소자'].includes(w));
    if (kws.some((kw) => text.includes(kw))) matchedLabs.push(lab.prof.split(' ')[0]);
  });
  const uniqueLabs = [...new Set(matchedLabs)];
  if (uniqueLabs.length) {
    delta += 6;
    fitReasons.push(`🔬 ${uniqueLabs.slice(0, 2).join('·')} 연구실 연계`);
  }

  const grp = jobMatch?.job?.exploreGroup || '';
  if (grp && profile.exploreVotes[grp] === 'like') {
    delta += 5;
    fitReasons.push('❤️ 내 관심 직무군 일치');
  } else if (grp && profile.exploreVotes[grp] === 'skip') {
    delta -= 8;
  }

  if (profile.codingPref === 'low') {
    if (/(장비|공정|신뢰성|emc|계측|fse|fae|tse|기술영업|고객품질|cqe|기술구매|scm|클린룸|설비|품질|생산기술|규격|인증)/.test(text)) {
      delta += 2;
    }
    if (/(프론트엔드|백엔드|웹개발|앱개발|임베디드|펌웨어|verilog|rtl|c\+\+)/.test(text)) {
      delta -= 8;
    }
  } else if (profile.codingPref === 'high' && /(임베디드|펌웨어|rtl|verilog|ai|비전|sw|데이터)/.test(text)) {
    delta += 5;
  }

  if (
    profile.mathPref === 'low' &&
    /(기술영업|tse|fae|고객품질|cqe|기술구매|scm|규격|인증|ktc|ktl|ips|상품기획|세미콘|semicon|오픈팹)/.test(text)
  ) {
    delta += 4;
    fitReasons.push('📉 저수학·문과×공대 적합');
  }

  if (
    profile.workStyle === 'people' &&
    /(fae|기술영업|tse|고객품질|cqe|기술구매|scm|상품기획|고객|솔루션|컨설팅|멘토링)/.test(text)
  ) {
    delta += 4;
    fitReasons.push('🤝 소통·기획 선호 일치');
  } else if (
    profile.workStyle === 'field' &&
    /(공정|설비|fse|cs엔지니어|클린룸|현장|평가|계측)/.test(text)
  ) {
    delta += 3;
  }

  if (profile.grade === '2' && stage === 'now_2nd') {
    delta += 3;
    fitReasons.push('🎯 2학년 지금 참여 가능');
  }
  if (
    !profile.exps.includes('fab') &&
    /(오픈팹|kanc|공정실습|나노종합기술원|한국나노기술원|idec|ksia|클린룸)/.test(text)
  ) {
    delta += 3;
    fitReasons.push('⚡ 무료 공정/장비실습');
  }

  const clampedDelta = Math.max(-14, Math.min(14, delta));
  return {
    baseScore,
    personalScore: Math.max(15, Math.min(99, baseScore + clampedDelta)),
    delta: clampedDelta,
    matchedLabs: uniqueLabs,
    fitReasons: [...new Set(fitReasons)].slice(0, 3),
  };
}

export function findMatchingStarDrafts(
  act: ActivityItem,
  jobMatch: {job: Job; readiness: JobCourseReadiness} | null,
  starVault: StarDraft[],
): StarDraft[] {
  if (!isCareerActionableActivity(act) || !starVault.length) return [];
  const targetText = `${act.title || ''} ${act.summary || ''} ${act.source || ''} ${act.category || ''} ${jobMatch?.job?.category || ''} ${jobMatch?.job?.subjects || ''}`.toLowerCase();
  const activeTokens = ACTIVITY_DOMAIN_TOKENS.filter((tok) => targetText.includes(tok));
  const srcTok = String(act.source || '')
    .toLowerCase()
    .replace(/\(주\)|코리아|korea|공식|채용관/g, '')
    .trim();

  return starVault
    .map((st) => {
      const sText = `${st.company} ${st.headline} ${st.promptType} ${st.star?.situation || ''} ${st.star?.action || ''} ${st.star?.result || ''} ${st.essay} ${st.memo}`.toLowerCase();
      let sc = 0;
      if (srcTok.length >= 2 && sText.includes(srcTok)) sc += 8;
      activeTokens.forEach((tok) => {
        if (sText.includes(tok)) sc += 2;
      });
      if (/트러블슈팅|rca|원인|계측|검증|문제해결|협업|설득|조율/.test(sText)) sc += 1;
      return {draft: st, score: sc};
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.draft);
}
