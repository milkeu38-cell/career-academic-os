import datetime
import sys
import unittest
from pathlib import Path

BOT_DIR = Path(__file__).resolve().parent.parent
if str(BOT_DIR) not in sys.path:
    sys.path.insert(0, str(BOT_DIR))

from config import GEMINI_MODELS, IDEC_ABSENCE_NOTE, KTL_CARD_NOTE
from crawler import apply_stale_while_revalidate, filter_incumbent_only
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record
from scoring import (
    classify_eligibility_tag,
    enrich_item_metadata,
    is_incumbent_only,
    score_item_locally,
)
from sources.base import SourceResult
from sources.dodream import DoDreamSource
from sources.idec import IdecSource
from sources.jobalio import JobAlioSource
from sources.kanc import KancSource
from sources.ksa import KsaSource
from sources.ksia import KsiaSource
from sources.ktl import KtlSource
from sources.sejong import SejongSource
from sources.ust import UstSource
from sources.work24 import Work24Source


class TestBotParsers(unittest.TestCase):
    def test_kanc_parser_keeps_open_and_drops_closed(self):
        html = """
        <table><tbody>
          <tr><td><a href="/cgnb02/snb05.do?mode=view&cid=101">■[무료교육]2027년도 오픈팹 장비교육 일정 안내</a></td><td>2027-01-02</td></tr>
          <tr><td><a href="/cgnb02/snb05.do?mode=view&cid=102">[마감]2027년 1월 오픈팹 장비교육 안내</a></td><td>2027-01-01</td></tr>
        </tbody></table>
        """
        board = {"name": "KANC 교육", "url": "https://css.kanc.re.kr/cgnb02/snb05.do", "limit": 10}
        items = KancSource.parse_board_html(html, board, [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "open_2nd")
        self.assertIn("오픈팹", items[0]["title"])

    def test_ksia_parser_filters_open_and_future_courses(self):
        payload = {
            "result": {
                "content": [
                    {
                        "lectId": 901,
                        "lectGb": "01",
                        "lectOpenYn": "Y",
                        "lectName": "반도체 불량분석 및 패키징 입문",
                        "regEndYmd": "20270215",
                        "lectTrgt": "ALL",
                        "lectPlace": "",
                        "lectDesc": "<p>무료 온라인 반도체 강좌</p>",
                    },
                    {
                        "lectId": 902,
                        "lectGb": "02",
                        "lectOpenYn": "N",
                        "lectName": "비공개 협약대학 전용 강좌",
                        "regEndYmd": "20270215",
                    },
                    {
                        "lectId": 903,
                        "lectGb": "01",
                        "lectOpenYn": "Y",
                        "lectName": "종료된 2025년 강좌",
                        "regEndYmd": "20250110",
                    },
                ]
            }
        }
        items = KsiaSource.parse_lectures_payload(payload, [], set(), today_iso="2027-01-01")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "open_2nd")
        self.assertIn("/lecture/online/detail/901", items[0]["url"])

    def test_idec_parser_attaches_absence_note_and_metro_tag(self):
        html = """
        <table>
          <tr>
            <td>성균관대-아카데미</td>
            <td>대면 &amp; 온라인</td>
            <td><a href="/edu/apply/view/123">반도체 공정 및 신뢰성 측정 실습</a></td>
            <td>2027-02-03 ~ 2027-02-05</td>
            <td>신청중</td>
          </tr>
          <tr>
            <td>부산대-아카데미</td>
            <td>대면</td>
            <td><a href="/edu/apply/view/124">종료된 강좌</a></td>
            <td>2026-12-01 ~ 2026-12-03</td>
            <td>마감</td>
          </tr>
        </table>
        """
        board = {"name": "IDEC 실시간 강좌", "url": "https://www.idec.or.kr/edu/apply/lst2/", "limit": 10}
        items = IdecSource.parse_board_html(html, board, [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["noticeNote"], IDEC_ABSENCE_NOTE)
        self.assertIn("수도권/온라인", items[0]["tags"])

    def test_ktl_parser_drops_incumbent_and_tags_card_note(self):
        payload = {
            "lctreList": [
                {
                    "eduSeq": 510,
                    "openYn": "Y",
                    "ctg1Nm": "미취업자",
                    "ctg2Nm": "고용노동부 국기훈련",
                    "eduNm": "품질적합성평가 실무자 양성과정",
                    "rceptPeriodBegin": "202701010000",
                    "rceptPeriodEnd": "202703302350",
                    "eduPeriodBegin": "20270401",
                    "eduPeriodEnd": "20270630",
                },
                {
                    "eduSeq": 511,
                    "openYn": "Y",
                    "ctg1Nm": "재직자",
                    "ctg2Nm": "재직자 전용",
                    "eduNm": "ISO 9001 재직자 전용 과정",
                    "rceptPeriodEnd": "202703302350",
                },
                {
                    "eduSeq": 512,
                    "openYn": "Y",
                    "ctg1Nm": "미취업자",
                    "ctg2Nm": "고용노동부 국기훈련",
                    "eduNm": "GMP 의약품 실무자 양성과정",
                    "rceptPeriodEnd": "202703302350",
                },
            ]
        }
        items = KtlSource.parse_edu_json(payload, [], set(), today_iso="2027-01-01")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["noticeNote"], KTL_CARD_NOTE)
        self.assertEqual(items[0]["eligibilityTag"], "upper_3rd_plus")

    def test_ksa_parser_filters_quality_training(self):
        html = """
        <table><tbody>
          <tr><td>1</td><td><a href="/bbs/ksa_kr/190/1/artclView.do">2027 청년 ISO 품질경영 실무 무료 교육생 모집</a></td><td>27.01.02</td></tr>
          <tr><td>2</td><td><a href="/bbs/ksa_kr/190/2/artclView.do">제731차 KS인증위원회 회의록 공지</a></td><td>27.01.02</td></tr>
          <tr><td>3</td><td><a href="/bbs/ksa_kr/190/3/artclView.do">(훈련과정 안내) 클라우드 기반 그룹웨어 개발자 양성과정</a></td><td>27.01.02</td></tr>
        </tbody></table>
        """
        items = KsaSource.parse_notice_html(html, "https://www.ksa.or.kr/ksa_kr/5217/subview.do", [], set())
        self.assertEqual(len(items), 1)
        self.assertIn("ISO", items[0]["title"])

    def test_dodream_parser_keeps_open_and_drops_closed_or_unrelated(self):
        html = """
        <div>
          <a href="/ko/program/career/view/5001">우수인증 D-12 m 100 [취업지원과] 2027-1 반도체 현직자 멘토링 특강 신청: 2027.01.01 ~ 2027.01.13</a>
          <a href="/ko/program/career/view/5002">우수인증 마감 m 50 [SW중심대학] 지난 창업 네트워킹 신청: 2026.11.10</a>
          <a href="/ko/program/major/view/5003">우수인증 D-5 [국어국문학과] 2027 시 창작 워크숍 신청: 2027.01.06</a>
        </div>
        """
        board = {"name": "두드림 취창업", "url": "https://do.sejong.ac.kr/ko/program/career", "tag": "취창업지원", "limit": 8}
        items = DoDreamSource.parse_program_html(html, board, [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "campus_must")
        self.assertIn("마일리지 100점", items[0]["benefitTag"])

    def test_sejong_board_captures_critical_25_and_internship(self):
        html = """
        <table><tbody>
          <tr><td><a href="?mode=view&articleNo=10">[현장실습] 2027-1학기 산학협력 장기현장실습(IPP) 학생 모집</a></td><td>2027-01-02</td></tr>
          <tr><td><a href="?mode=view&articleNo=11">2027학년도 심리검사 패키지 신청 안내</a></td><td>2027-01-02</td></tr>
        </tbody></table>
        """
        board = {"name": "세종대 일반공지", "url": "https://www.sejong.ac.kr/kor/intro/notice1.do", "mode": "sejong_general", "limit": 8}
        items, _, passed, _ = SejongSource.parse_board_html(html, board, [], set())
        self.assertEqual(passed, 1)
        self.assertEqual(items[0]["eligibilityTag"], "campus_must")
        self.assertIn("25핵심", items[0]["tags"])

    def test_ust_parser_keeps_internship_and_drops_results(self):
        html = """
        <table><tbody>
          <tr><td><a href="#view" onclick="javascript: fn_search_detail('B001'); return false;">2027년 하계 UST 연구인턴십 참가 학부생 모집 안내</a></td><td>2027-04-10</td></tr>
          <tr><td><a href="#view" onclick="javascript: fn_search_detail('B002'); return false;">2027년 전기 1차 합격자 발표</a></td><td>2027-01-02</td></tr>
        </tbody></table>
        """
        board = {"name": "UST 입학공지", "url": "https://www.ust.ac.kr/bbs/BBSMSTR_000000000793/list.do", "bbs_id": "BBSMSTR_000000000793", "limit": 6}
        items = UstSource.parse_bbs_html(html, board, [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "public_intern")
        self.assertIn("nttId=B001", items[0]["url"])

    def test_jobalio_parser_filters_intern_and_drops_special_or_hospital(self):
        html = """
        <table><tbody>
          <tr>
            <td></td><td>10</td>
            <td><a href="/recruitview.do?idx=9001">2027년 상반기 체험형 청년인턴(전기·전자/기술) 모집</a></td>
            <td>한국전력공사</td><td>서울 외 2</td><td>청년인턴(체험형)</td><td>2027.01.01</td><td>27.01.20 D-19</td><td>진행중</td>
          </tr>
          <tr>
            <td></td><td>9</td>
            <td><a href="/recruitview.do?idx=9002">2027년 상반기 체험형 청년인턴(장애인 전형) 모집</a></td>
            <td>대한무역투자진흥공사</td><td>서울</td><td>청년인턴(체험형)</td><td>2027.01.01</td><td>27.01.20 D-19</td><td>진행중</td>
          </tr>
          <tr>
            <td></td><td>8</td>
            <td><a href="/recruitview.do?idx=9003">2027년 의료요원 초빙 공고</a></td>
            <td>경북대학교병원</td><td>대구</td><td>정규직</td><td>2027.01.01</td><td>27.01.20 D-19</td><td>진행중</td>
          </tr>
          <tr>
            <td></td><td>7</td>
            <td><a href="/recruitview.do?idx=9004">2026년 하반기 체험형 청년인턴 채용</a></td>
            <td>한국전력공사</td><td>서울</td><td>청년인턴(체험형)</td><td>2026.12.01</td><td>26.12.28 D+4</td><td>마감</td>
          </tr>
        </tbody></table>
        """
        items = JobAlioSource.parse_recruit_html(html, "체험인턴", [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "public_intern")
        self.assertEqual(items[0]["source"], "한국전력공사")

    def test_work24_parser_keeps_semiconductor_project_and_drops_welfare(self):
        html = """
        <ul>
          <li>
            프로젝트형 마감 D-5 공유 찜 [한국기계연구원] 첨단 반도체 패키징 기술 동향 분석
            직무 연구·R&amp;D 특화유형 해당없음 지역 지역무관 모집인원 8명 모집기간 26-12-23 ~ 27-01-15
            <button onclick="javascript:fn_bkmk('PG0020442202612220002','', this);">찜</button>
          </li>
          <li>
            인턴형 마감 D-3 공유 찜 (사참 12기) (남산실버복지센타) 경영사무(요양팀)
            직무 경영·사무 특화유형 사회참여형 지역 서울 모집기간 26-12-30 ~ 27-01-04
            <button onclick="javascript:fn_bkmk('PG0031168202612290006','', this);">찜</button>
          </li>
        </ul>
        """
        items = Work24Source.parse_program_html(html, [], set())
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["eligibilityTag"], "open_2nd")
        self.assertEqual(items[0]["category"], "반도체/공정")


class TestScoringEligibilityAndSwr(unittest.TestCase):
    def test_incumbent_only_auto_drop_with_student_override(self):
        drop_cases = [
            {"title": "[ISO] 재직자 전용 품질심사원 과정", "summary": "대상 : 재직자"},
            {"title": "협약기업 재직자 반도체 직무 향상 교육", "summary": ""},
            {"title": "중소기업 기업 대표 ESG 세미나", "summary": ""},
            {"title": "[KSIA공지] [교육모집] 반도체 설계 Tool 재직자 역량강화과정", "summary": ""},
        ]
        for case in drop_cases:
            self.assertTrue(is_incumbent_only(case), f"Should drop: {case['title']}")

        keep_cases = [
            {"title": "반도체 공정 실무 (재직자 교육 및 재학생 가능)", "summary": "대학생 누구나 신청 가능"},
            {"title": "KANC 무료 오픈팹 장비교육", "summary": "미취업자·학부생 대상"},
        ]
        for case in keep_cases:
            self.assertFalse(is_incumbent_only(case), f"Should keep: {case['title']}")

        kept, dropped = filter_incumbent_only(drop_cases + keep_cases)
        self.assertEqual(len(kept), 2)
        self.assertEqual(dropped, 4)

    def test_eligibility_tagging_and_enrichment(self):
        idec_item = enrich_item_metadata({
            "title": "[IDEC] 반도체 소자 측정 단기강좌",
            "summary": "수료증 발급 무료 과정",
            "source": "IDEC",
            "source_type": "official",
            "sourceGroup": "idec",
        })
        self.assertEqual(idec_item["eligibilityTag"], "open_2nd")
        self.assertEqual(idec_item["noticeNote"], IDEC_ABSENCE_NOTE)
        self.assertIn("무료", idec_item.get("benefitTag", ""))

        alio_item = enrich_item_metadata({
            "title": "[알리오·한국전력] 체험형 청년인턴 모집",
            "summary": "청년인턴(체험형)",
            "source": "한국전력",
            "source_type": "official",
            "sourceGroup": "jobalio",
        })
        self.assertEqual(alio_item["eligibilityTag"], "public_intern")

        campus_item = enrich_item_metadata({
            "title": "[두드림] 현직자 멘토링",
            "summary": "세종대 비교과",
            "source": "세종대 두드림",
            "source_type": "school",
            "sourceGroup": "dodream",
        })
        self.assertEqual(campus_item["eligibilityTag"], "campus_must")

        ktl_item = enrich_item_metadata({
            "title": "[KTL] 품질적합성평가 국기훈련 과정",
            "summary": "고용노동부 국기훈련",
            "source": "KTL 아카데미",
            "source_type": "official",
            "sourceGroup": "ktl",
        })
        self.assertEqual(ktl_item["eligibilityTag"], "upper_3rd_plus")
        self.assertEqual(ktl_item["noticeNote"], KTL_CARD_NOTE)

        hitech_item = enrich_item_metadata({
            "title": "[KSIA공지] 한국폴리텍대학 반도체 하이테크과정 신입생 모집",
            "summary": "KSIA 반도체 교육 공지",
            "source": "KSIA",
            "source_type": "official",
            "sourceGroup": "ksia",
            "tags": ["반도체교육", "KSIA", "2학년도전"],
        })
        self.assertEqual(hitech_item["eligibilityTag"], "upper_3rd_plus")

    def test_three_axis_precision_scoring(self):
        target_item = {
            "title": "TI Korea B2B 기술영업(TSE) · FAE 및 CQE 체험형 인턴 무료 멘토링",
            "summary": "ISO 규격인증 및 반도체 장비 CS/FSE 직무 탐색, 수료증 제공",
            "source": "텍사스인스트루먼트",
            "source_type": "official",
            "sourceGroup": "kanc",
            "tags": ["무료"],
        }
        sw_bootcamp = {
            "title": "React Spring 풀스택 웹개발 백엔드 코딩 부트캠프 (부산 대면 필수)",
            "summary": "자바 스프링 백엔드 및 프론트엔드 개발자 양성",
            "source": "SW아카데미",
            "source_type": "news",
            "sourceGroup": "news",
            "tags": [],
        }
        target_score, _, _ = score_item_locally(target_item)
        sw_score, _, _ = score_item_locally(sw_bootcamp)
        self.assertGreaterEqual(target_score, 85)
        self.assertLess(sw_score, 55)

    def test_2027_supercycle_keyword_scoring_and_model_chain(self):
        # Verify 2027 official Gemini model chain (Hydrogen upgrade, retired models excluded)
        self.assertEqual(GEMINI_MODELS[0], "gemini-3.5-flash-lite")
        self.assertIn("gemini-4-hydrogen", GEMINI_MODELS)
        self.assertNotIn("gemini-3.5-flash", GEMINI_MODELS)
        self.assertNotIn("gemini-2.5-flash", GEMINI_MODELS)
        self.assertNotIn("gemini-4-neon", GEMINI_MODELS)

        power_hvdc_item = {
            "title": "효성중공업 · 일진전기 북미 AI 데이터센터 HVDC 초고압 변압기 전력기기 기술영업 신입",
            "summary": "전력기기 해외영업 및 프로젝트 수행 채용",
            "source": "효성중공업",
            "source_type": "official",
            "sourceGroup": "official_portal",
            "tags": [],
        }
        packaging_item = {
            "title": "한화세미텍 HBM TC본더 · 하이브리드본딩 어드밴스드패키징 B2B영업·QA 채용전제형 인턴",
            "summary": "삼성전기 AI 서버용 MLCC·FC-BGA 및 HBM 패키징 장비 신입 모집",
            "source": "한화세미텍",
            "source_type": "official",
            "sourceGroup": "official_portal",
            "tags": [],
        }
        eu_cra_item = {
            "title": "국표원 해외인증지원센터(KnowTBT) EU CRA 사이버복원력 해외인증 실무 교육생 모집",
            "summary": "2027-12-11 EU CRA 전면 시행 대비 해외인증 규격 대응 및 대학생 첫 경력 연계",
            "source": "한국표준협회",
            "source_type": "official",
            "sourceGroup": "ksa",
            "tags": ["무료"],
        }
        first_career_item = {
            "title": "2027 대학생 첫 경력 · 미래내일 일경험 반도체·전력기기 직무 인턴 모집",
            "summary": "수당 지원 및 첫 경력 인증서 발급",
            "source": "고용24",
            "source_type": "official",
            "sourceGroup": "work24",
            "tags": [],
        }

        for case in (power_hvdc_item, packaging_item, eu_cra_item, first_career_item):
            sc, reason, _ = score_item_locally(case)
            self.assertGreaterEqual(sc, 82, f"Expected >= 82 for {case['title']}, got {sc} ({reason})")

    def test_stale_while_revalidate_preserves_unexpired_only(self):
        prev_items = [
            {
                "id": "kanc-valid",
                "sourceGroup": "kanc",
                "title": "유효한 KANC 오픈팹 교육",
                "deadline": "마감 2027-02-10",
                "tags": ["KANC실시간"],
            },
            {
                "id": "kanc-expired",
                "sourceGroup": "kanc",
                "title": "만료된 KANC 교육",
                "deadline": "마감 2026-12-15",
                "tags": ["KANC실시간"],
            },
            {
                "id": "idec-ok",
                "sourceGroup": "idec",
                "title": "IDEC 정상 수집 항목",
                "deadline": "마감 2027-02-20",
                "tags": [],
            },
        ]
        results = [
            SourceResult(source_id="kanc", source_name="KANC", source_group="kanc", ok=False, items=[], error="ReadTimeout"),
            SourceResult(source_id="idec", source_name="IDEC", source_group="idec", ok=True, items=[{"id": "idec-new"}]),
        ]
        apply_stale_while_revalidate(results, prev_items, today_date=datetime.date(2027, 1, 1))
        self.assertEqual(len(results[0].items), 1)
        self.assertEqual(results[0].items[0]["id"], "kanc-valid")
        self.assertEqual(results[0].stale_preserved, 1)
        self.assertIn("SWR보존", results[0].items[0]["tags"])
        # Healthy source must NOT be touched by SWR
        self.assertEqual(len(results[1].items), 1)
        self.assertEqual(results[1].items[0]["id"], "idec-new")

    def test_dedupe_canonical_url_and_alias_similarity(self):
        u1 = canonical_url("https://example.com/job?id=10&utm_source=rss&ref=abc")
        u2 = canonical_url("https://example.com/job/?id=10")
        self.assertEqual(u1, u2)

        r1 = build_dedupe_record("SK 하이닉스 2027 상반기 신입 공개채용 설명회", "https://a.com/1", "2027-01-01")
        r2 = build_dedupe_record("[단독] SK하이닉스 2027 상반기 공채 채용설명회 개최", "https://b.com/2", "2027-01-02")
        self.assertTrue(is_duplicate_record(r2, [r1], {r1["url"]}))

        r3 = build_dedupe_record("한국나노기술원 2027년 오픈팹 장비교육 모집", "https://kanc.re.kr/1", "2027-01-02")
        self.assertFalse(is_duplicate_record(r3, [r1], {r1["url"]}))


if __name__ == "__main__":
    unittest.main()
