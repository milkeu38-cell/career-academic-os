import {getEffectiveSem, isGradeActive, isGradeEarned} from '../core/academicEngine';
import {getLabExploreMatch} from '../core/diagnosisEngine';
import {clipText} from '../core/utils';
import {EXPLORE_TRACKS_2ND} from '../data/careers';
import {SEJONG_LABS} from '../data/labs_29';
import {useCareerOs} from '../state/CareerOsContext';

const KNOWN_TOOLS = [
  '오실로스코프', '함수발생기', '멀티미터', 'DMM', '파워서플라이', '납땜/PCB',
  'PSpice', 'LTSpice', 'MATLAB', 'LabVIEW', '스펙트럼', 'VNA', '클린룸',
  'SEM', 'PLC', 'Excel', 'SPC', 'Minitab', 'JMP', 'Spotfire', '8D', 'FMEA', '데이터시트', 'PPT', 'Python',
];

export function PrintSheet() {
  const {
    printSheet,
    profile,
    academicStats,
    allCourses,
    grades,
    simConfig,
    archive,
  } = useCareerOs();

  if (!printSheet) return <div id="print-sheet-root" />;

  const todayStr = new Date().toISOString().slice(0, 10);
  const gpaNum =
    academicStats.overallGpa > 0
      ? academicStats.overallGpa
      : parseFloat(profile.gpa) || 0;
  const gpaPct = gpaNum > 0 ? (gpaNum * 10 + 55).toFixed(1) : '-';

  if (printSheet.mode === 'cv' && printSheet.labId) {
    const lab = SEJONG_LABS.find((l) => l.id === printSheet.labId);
    if (!lab) return <div id="print-sheet-root" />;

    const labText = `${lab.track} ${lab.research} ${(lab.filterTags || []).join(' ')}`.toLowerCase();
    const labWords = labText.split(/[\s,/·()]+/).filter((w) => w.length >= 2);
    const relCourses = allCourses
      .filter((c) => {
        const g = grades[c.id] || '';
        const isMajorOrLab =
          c.academicType === 'majorReq' ||
          c.academicType === 'majorElec' ||
          c.isLab ||
          (c.designStep || 0) > 0 ||
          c.id === 'msc-bphys';
        return isMajorOrLab && isGradeActive(g);
      })
      .map((c) => {
        const g = grades[c.id] || '';
        const cText = `${c.name} ${(c.tracks || []).join(' ')}`.toLowerCase();
        let rel = isGradeEarned(g) ? 5 : 2;
        if (c.isLab || (c.designStep || 0) > 0) rel += 4;
        labWords.forEach((w) => {
          if (cText.includes(w)) rel += 6;
        });
        return {
          name: c.name.split(' [')[0],
          typeLabel: c.isLab
            ? '실험'
            : c.designStep
              ? `설계${c.designStep}`
              : c.academicType === 'majorReq'
                ? '전필'
                : '전선',
          sem: getEffectiveSem(c, simConfig),
          grade: g === 'PLAN' ? '수강예정' : g,
          rel,
        };
      })
      .sort((a, b) => b.rel - a.rel)
      .slice(0, 10);

    const foundTools = new Set<string>();
    archive.forEach((item) => {
      item.tools?.forEach((t) => {
        if (t) foundTools.add(t);
      });
      const txt = `${item.title} ${item.detail}`;
      KNOWN_TOOLS.forEach((k) => {
        if (txt.toLowerCase().includes(k.toLowerCase())) foundTools.add(k);
      });
    });
    const tools = Array.from(foundTools);
    const exploreMatches = getLabExploreMatch(lab, profile.exploreVotes, EXPLORE_TRACKS_2ND);
    const engText =
      profile.english === 'ih'
        ? 'IH / AL 이상'
        : profile.english === 'im'
          ? 'IM2 ~ IM3'
          : '취득 예정';

    return (
      <div id="print-sheet-root">
        <div className="ps-header">
          <div>
            <h1 className="ps-title">학부연구생 · 연구실 인턴십 지원 요약서 (1-Page CV)</h1>
            <div className="ps-sub">
              <strong>지원 연구실:</strong> {lab.prof} · {lab.track} ({lab.office})
            </div>
          </div>
          <div className="ps-meta-right">
            <div>
              <strong>소속:</strong> {profile.major} ({profile.grade}학년)
            </div>
            <div>
              <strong>성명 / 학번:</strong> OOO / XXXXXXXX
            </div>
            <div>
              <strong>연락처 / 이메일:</strong> 010-XXXX-XXXX / (기입)
            </div>
          </div>
        </div>

        <div className="ps-kpi-row">
          <div className="ps-kpi-box">
            <span>전체 평점 (백분율)</span>
            <strong>{gpaNum > 0 ? gpaNum.toFixed(2) : '-'} / 4.50</strong>
            <small>환산 {gpaPct}점 (GPA×10+55)</small>
          </div>
          <div className="ps-kpi-box">
            <span>전공 평점</span>
            <strong>
              {academicStats.majorGpa > 0 ? `${academicStats.majorGpa.toFixed(2)} / 4.50` : '산출 전'}
            </strong>
            <small>
              전필 {academicStats.majorReqEarned}/33 · 전선 {academicStats.majorElecEarned}/39
            </small>
          </div>
          <div className="ps-kpi-box">
            <span>총 이수학점</span>
            <strong>{academicStats.totalEarned} / 130</strong>
            <small>수강예정 포함 {academicStats.totalWithPlan}학점</small>
          </div>
          <div className="ps-kpi-box">
            <span>어학 · 졸업인증</span>
            <strong>인증 {academicStats.certPassedCount} / 2</strong>
            <small>어학: {engText}</small>
          </div>
        </div>

        <div className="ps-section">
          <h2 className="ps-sec-title">1. 지원 동기 및 관심 연구 주제</h2>
          <p style={{margin: 0, fontSize: '8.7pt'}}>
            <strong>희망 진로:</strong> {lab.targetJobs}
            {exploreMatches.length ? ` (관심 트랙: ${exploreMatches.join(' · ')})` : ''}
            <br />
            <strong>관심 연구분야:</strong> {lab.research}
            <br />
            <strong>지원 요약:</strong> 학부 전공 교과 및 계측·실험 실습을 바탕으로 교수님 연구실의 핵심 연구 주제에 참여하여 실물 측정·분석 및 하드웨어 문제해결(RCA) 역량을 심화하고자 합니다.
          </p>
        </div>

        <div className="ps-section">
          <h2 className="ps-sec-title">2. 연구실 관련 주요 이수 · 수강예정 교과목</h2>
          {relCourses.length > 0 ? (
            <table className="ps-table">
              <thead>
                <tr>
                  <th>교과목명</th>
                  <th style={{width: '65px'}}>구분</th>
                  <th style={{width: '95px'}}>이수 학기</th>
                  <th style={{width: '72px'}}>성적/상태</th>
                </tr>
              </thead>
              <tbody>
                {relCourses.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td>{c.typeLabel}</td>
                    <td>{c.sem}</td>
                    <td>{c.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{margin: 0, fontSize: '8.4pt', color: '#666'}}>
              ※ 학사 탭 교과목 목록에 이수·수강예정 과목을 입력하면 자동 반영됩니다.
            </p>
          )}
        </div>

        <div className="ps-section">
          <h2 className="ps-sec-title">3. 활용 가능 계측기 · 엔지니어링 툴</h2>
          <div className="ps-chips">
            {tools.length > 0 ? (
              tools.map((t) => (
                <span key={t} className="ps-chip">
                  {t}
                </span>
              ))
            ) : (
              <span className="ps-chip">
                오실로스코프 · 기본 계측기 (30초 실습기록 추가 시 자동 반영)
              </span>
            )}
          </div>
        </div>

        <div className="ps-section">
          <h2 className="ps-sec-title">4. 주요 실험 · 프로젝트 · 교육 포트폴리오</h2>
          {archive.length > 0 ? (
            <ul className="ps-list">
              {archive.slice(0, 5).map((a) => (
                <li key={String(a.id)}>
                  <strong>
                    [{a.date} · {a.category}] {a.title}
                  </strong>
                  {a.detail ? ` — ${a.detail}` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{margin: 0, fontSize: '8.4pt', color: '#666'}}>
              ※ 홈 아카이브 또는 교과목 [30초 실습기록] 작성 시 자동 반영됩니다.
            </p>
          )}
        </div>

        <div className="ps-footer">
          <span>Generated by Career &amp; Academic OS v8.0 · 제출 전 성명/학번/연락처 기입 후 PDF 저장</span>
          <span>작성일: {todayStr}</span>
        </div>
      </div>
    );
  }

  const items = printSheet.starItems || [];
  return (
    <div id="print-sheet-root">
      <div className="ps-header">
        <div>
          <h1 className="ps-title">면접 · 서류 실전 STAR 치트시트 ({items.length}선)</h1>
          <div className="ps-sub">
            필터 기준: {printSheet.filterNote || '전체 유형'} · 핵심 수치·RCA 행동 1초 복기용
          </div>
        </div>
        <div className="ps-meta-right">
          <div>
            <strong>지원자:</strong> {profile.major}
          </div>
          <div>
            <strong>평점(백분율):</strong> {gpaNum > 0 ? `${gpaNum.toFixed(2)} (${gpaPct}점)` : '-'}
          </div>
          <div>
            <strong>출력일:</strong> {todayStr}
          </div>
        </div>
      </div>

      {items.map((v, idx) => (
        <div key={v.id} className="ps-star-card">
          <div className="ps-star-head">
            <div className="ps-star-title">
              #{idx + 1}. {v.headline || 'STAR 경험'}
            </div>
            <div className="ps-star-meta">
              {v.company || '-'} · {v.promptType || 'STAR'} · {(v.essay || '').length}자
            </div>
          </div>
          <div className="ps-star-grid">
            <div>
              <strong>[S 상황]</strong> {clipText(v.star?.situation || '-', 120)}
            </div>
            <div>
              <strong>[T 과제]</strong> {clipText(v.star?.task || '-', 120)}
            </div>
            <div>
              <strong>[A 행동]</strong> {clipText(v.star?.action || '-', 140)}
            </div>
            <div>
              <strong>[R 결과]</strong> {clipText(v.star?.result || '-', 130)}
            </div>
          </div>
          {v.followupQuestions?.length > 0 && (
            <div className="ps-star-q">
              <strong>🔥 예상 압박 질문:</strong>{' '}
              {v.followupQuestions
                .slice(0, 2)
                .map(
                  (q) =>
                    `Q. ${clipText(q.question, 65)}${q.defense_tip ? ` → ${clipText(q.defense_tip, 70)}` : ''}`,
                )
                .join(' / ')}
            </div>
          )}
          {v.memo && (
            <div className="ps-star-q">
              <strong>📝 메모:</strong> {clipText(v.memo, 110)}
            </div>
          )}
        </div>
      ))}

      <div className="ps-footer">
        <span>Generated by Career &amp; Academic OS · 면접 전 핵심 수치·계측기·트러블슈팅 논리 확인용</span>
        <span>총 {items.length}건 수록</span>
      </div>
    </div>
  );
}
