from __future__ import annotations

from datetime import datetime

import requests

from config import KST, KTL_BASE_URL, KTL_CARD_NOTE, KTL_EDU_LIST_API
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, stable_id
from scoring import is_incumbent_only
from sources.base import HTTP_TIMEOUT, BaseSource, SourceResult, clean_board_title

KTL_RELEVANT_KWS = (
    "반도체", "전자", "전기", "시험", "인증", "품질", "iso", "6시그마", "식스시그마",
    "적합성", "소자", "기술문서", "신뢰성", "계측", "kolas", "emc", "qme", "배터리", "전장",
)
KTL_DROP_KWS = ("의료기기", "gmp", "바이오", "의약품", "화장품", "식품")


def _fmt_ktl_date(raw: str | None) -> str:
    s = str(raw or "").strip()
    if len(s) >= 8 and s[:8].isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return ""


class KtlSource(BaseSource):
    source_id = "ktl"
    source_name = "KTL 아카데미(시험인증)"
    source_group = "ktl"

    @staticmethod
    def parse_edu_json(
        payload: dict,
        seen_records: list,
        seen_urls: set,
        today_iso: str | None = None,
        limit: int = 12,
    ) -> list[dict]:
        today = today_iso or datetime.now(KST).strftime("%Y-%m-%d")
        rows = payload.get("lctreList") or []

        # 최신 과정 우선 (eduSeq / 접수마감일 내림차순)
        sorted_rows = sorted(
            rows,
            key=lambda r: (str(r.get("rceptPeriodEnd") or ""), int(r.get("eduSeq") or 0)),
            reverse=True,
        )

        collected: list[dict] = []
        for row in sorted_rows:
            if len(collected) >= limit:
                break
            if str(row.get("openYn") or "Y").upper() != "Y":
                continue

            title = clean_board_title(str(row.get("eduNm") or ""))
            if len(title) < 4:
                continue

            ctg1 = clean_board_title(str(row.get("ctg1Nm") or ""))
            ctg2 = clean_board_title(str(row.get("ctg2Nm") or ""))
            rcept_end = _fmt_ktl_date(row.get("rceptPeriodEnd"))
            edu_begin = _fmt_ktl_date(row.get("eduPeriodBegin"))
            edu_end = _fmt_ktl_date(row.get("eduPeriodEnd"))

            # 마감 지난 구 과정 제외
            if rcept_end and rcept_end < today:
                continue

            # 재직자 전용 과정은 즉시 드롭
            probe_item = {"title": title, "summary": f"대상: {ctg1} {ctg2}", "tags": [ctg1, ctg2]}
            if "재직자" in ctg1 or is_incumbent_only(probe_item):
                continue

            hay = f"{title} {ctg2}".lower()
            if any(bad in hay for bad in KTL_DROP_KWS) and not any(
                good in hay for good in ("반도체", "전자", "품질적합성", "소자", "시험인증")
            ):
                continue
            if not any(kw in hay for kw in KTL_RELEVANT_KWS):
                continue

            edu_seq = row.get("eduSeq")
            link = (
                f"{KTL_BASE_URL}/user/edu/eduView.do?eduSeq={edu_seq}&srchCtgry=2"
                if edu_seq
                else f"{KTL_BASE_URL}/user/edu/eduList.do?srchCtgry=2"
            )
            record = build_dedupe_record(title, link, rcept_end)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            is_k_card = any(k in f"{ctg2} {title}" for k in ("국기훈련", "계좌제", "내일배움"))
            tags = ["KTL아카데미", "시험인증/품질", ctg2 or "미취업자교육"]
            notice_note = KTL_CARD_NOTE if is_k_card else ""

            collected.append(
                {
                    "id": stable_id("ktl", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "future_jd" if is_k_card else "now_2nd",
                    "eligibilityTag": "upper_3rd_plus" if is_k_card else "open_2nd",
                    "noticeNote": notice_note,
                    "benefitTag": "국비지원 · 수료증" if is_k_card else "무료 · 시험인증",
                    "sourceGroup": "ktl",
                    "category": "장비/현장",
                    "title": f"[KTL] {title}",
                    "source": "KTL 아카데미(한국산업기술시험원)",
                    "tags": tags,
                    "deadline": f"접수 ~{rcept_end}" if rcept_end else "모집 확인",
                    "summary": (
                        f"[KTL 아카데미 · {ctg2 or '미취업자'}] "
                        + (f"교육 {edu_begin}~{edu_end} · " if edu_begin else "")
                        + "공인 시험인증·품질·ISO 실무 과정"
                        + (f" ({notice_note})" if notice_note else "")
                    )[:155],
                    "url": link,
                    "_sort_date": rcept_end,
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        seen_records: list = []
        seen_urls: set = set()
        res = session.post(
            KTL_EDU_LIST_API,
            data={"srchCtgry": "2", "page": "1", "row": "100"},
            headers={"X-Requested-With": "XMLHttpRequest"},
            timeout=HTTP_TIMEOUT,
        )
        res.raise_for_status()
        items = self.parse_edu_json(res.json(), seen_records, seen_urls)
        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=True,
            items=items,
            note=f"미취업자/오픈 {len(items)}건",
        )
