from __future__ import annotations

from datetime import datetime

import requests

from config import KSIA_BASE_URL, KSIA_LECTURE_API, KSIA_NOTICE_API, KSIA_RECRUIT_API, KST
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, stable_id
from sources.base import HTTP_TIMEOUT, BaseSource, SourceResult, clean_board_title, clean_html, polite_sleep

KSIA_NOTICE_IGNORE = ("서비스 점검", "이용 일시 중단", "개인정보처리방침", "시스템 점검")


def _fmt_ymd(raw: str | None) -> str:
    s = str(raw or "").strip().replace("-", "").replace(".", "")
    if len(s) >= 8 and s[:8].isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return ""


class KsiaSource(BaseSource):
    source_id = "ksia"
    source_name = "한국반도체아카데미(KSIA)"
    source_group = "ksia"

    @staticmethod
    def parse_lectures_payload(
        payload: dict,
        seen_records: list,
        seen_urls: set,
        today_iso: str | None = None,
        limit: int = 12,
    ) -> list[dict]:
        today = today_iso or datetime.now(KST).strftime("%Y-%m-%d")
        rows = (payload.get("result") or {}).get("content") or []
        collected: list[dict] = []

        for row in rows:
            if len(collected) >= limit:
                break
            if str(row.get("lectOpenYn") or "").upper() != "Y":
                continue
            title = clean_board_title(str(row.get("lectName") or ""))
            if len(title) < 4:
                continue
            reg_end = _fmt_ymd(row.get("regEndYmd"))
            if reg_end and reg_end < today:
                continue

            lect_id = row.get("lectId")
            lect_gb = str(row.get("lectGb") or "01")
            is_online = lect_gb == "01"
            mode_label = "무료 온라인" if is_online else "오프라인/실습"
            place = clean_board_title(str(row.get("lectPlace") or ""))
            trgt = str(row.get("lectTrgt") or "ALL").upper()
            link = (
                f"{KSIA_BASE_URL}/lecture/{'online' if is_online else 'offline'}/detail/{lect_id}"
                if lect_id
                else KSIA_BASE_URL
            )

            record = build_dedupe_record(title, link, reg_end)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            tags = ["KSIA실시간", "2학년도전", mode_label]
            if place:
                tags.append(place[:20])
            desc = clean_html(str(row.get("lectDesc") or row.get("lectIntro") or ""), max_len=110)

            collected.append(
                {
                    "id": stable_id("ksia-lect", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "now_2nd",
                    "eligibilityTag": "open_2nd",
                    "benefitTag": "무료 · 수료증",
                    "sourceGroup": "ksia",
                    "category": "반도체/공정",
                    "title": f"[KSIA] {title}",
                    "source": "한국반도체아카데미(KSIA)",
                    "tags": tags,
                    "deadline": f"접수 ~{reg_end}" if reg_end else "상시/접수중",
                    "summary": (
                        f"[한국반도체아카데미 · {mode_label}] "
                        + (f"장소: {place} · " if place else "")
                        + (f"대상: {trgt} · " if trgt else "")
                        + (desc or "무료 반도체 이론·실무 교육 과정입니다.")
                    )[:155],
                    "url": link,
                    "_sort_date": reg_end,
                }
            )
        return collected

    @staticmethod
    def parse_notices_payload(
        payload: dict,
        seen_records: list,
        seen_urls: set,
        is_recruit: bool = False,
        limit: int = 6,
    ) -> list[dict]:
        rows = (payload.get("result") or {}).get("content") or []
        collected: list[dict] = []

        for row in rows:
            if len(collected) >= limit:
                break
            title = clean_board_title(str(row.get("title") or ""))
            if len(title) < 5:
                continue
            if any(ig in title for ig in KSIA_NOTICE_IGNORE):
                continue

            board_id = row.get("boardId")
            pub_iso = _fmt_ymd(row.get("regDt") or row.get("createDate"))
            path = "insights/recruitInfo" if is_recruit else "insights/notice"
            link = f"{KSIA_BASE_URL}/{path}/{board_id}" if board_id else KSIA_BASE_URL
            record = build_dedupe_record(title, link, pub_iso)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            summary = clean_html(str(row.get("content") or ""), max_len=125)
            is_upper = is_recruit or any(
                k in f"{title} {summary}"
                for k in ("하이테크과정", "졸업예정", "졸업(예정)", "국기훈련", "내일배움카드")
            )
            collected.append(
                {
                    "id": stable_id("ksia-rec" if is_recruit else "ksia-not", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "future_jd" if is_upper else "now_2nd",
                    "eligibilityTag": "upper_3rd_plus" if is_upper else "open_2nd",
                    "benefitTag": "반도체채용정보" if is_recruit else "무료/공지",
                    "sourceGroup": "ksia",
                    "category": "장비/현장" if is_recruit else "반도체/공정",
                    "title": f"[KSIA{'채용' if is_recruit else '공지'}] {title}",
                    "source": "한국반도체아카데미(KSIA)",
                    "tags": ["KSIA실시간", "반도체채용" if is_recruit else "아카데미공지"],
                    "deadline": f"게시 {pub_iso}" if pub_iso else "공지 확인",
                    "summary": summary or "[한국반도체아카데미] 공식 공지/교육 안내입니다.",
                    "url": link,
                    "_sort_date": pub_iso,
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        notes: list[str] = []
        ok_calls = 0

        # 1) 공개 교육 강좌 (최대 2페이지 스캔하여 공개(lectOpenYn='Y') 과정 확보)
        lect_items: list[dict] = []
        for page in (1, 2):
            if page > 1:
                polite_sleep()
            try:
                res = session.post(
                    KSIA_LECTURE_API,
                    json={"page": page, "size": 25},
                    timeout=HTTP_TIMEOUT,
                )
                res.raise_for_status()
                lect_items.extend(
                    self.parse_lectures_payload(res.json(), seen_records, seen_urls, limit=12 - len(lect_items))
                )
                ok_calls += 1
                if len(lect_items) >= 10:
                    break
            except Exception as exc:
                notes.append(f"강좌p{page} 오류({type(exc).__name__})")
        collected.extend(lect_items)
        notes.append(f"강좌 {len(lect_items)}건")

        # 2) 공지사항
        polite_sleep()
        try:
            res_n = session.post(KSIA_NOTICE_API, json={"page": 1, "size": 10}, timeout=HTTP_TIMEOUT)
            res_n.raise_for_status()
            n_items = self.parse_notices_payload(res_n.json(), seen_records, seen_urls, is_recruit=False, limit=5)
            collected.extend(n_items)
            ok_calls += 1
            notes.append(f"공지 {len(n_items)}건")
        except Exception as exc:
            notes.append(f"공지 오류({type(exc).__name__})")

        # 3) 반도체 채용정보
        polite_sleep()
        try:
            res_r = session.post(KSIA_RECRUIT_API, json={"page": 1, "size": 8}, timeout=HTTP_TIMEOUT)
            res_r.raise_for_status()
            r_items = self.parse_notices_payload(res_r.json(), seen_records, seen_urls, is_recruit=True, limit=5)
            collected.extend(r_items)
            ok_calls += 1
            notes.append(f"채용 {len(r_items)}건")
        except Exception as exc:
            notes.append(f"채용 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_calls > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_calls > 0 else "KSIA API 조회 실패",
        )
