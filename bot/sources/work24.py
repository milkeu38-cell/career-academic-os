from __future__ import annotations

import re

import requests
from bs4 import BeautifulSoup

from config import WORK24_YW_LIST_URL
from dedupe import build_dedupe_record, is_duplicate_record, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
)

WORK24_TARGET_JOBS = (
    "연구·r&d", "생산·제조", "영업·해외영업", "반도체", "전자", "전기", "품질",
    "신뢰성", "장비", "패키징", "광학", "인증", "기술", "구매", "scm", "기획", "it",
)
WORK24_DROP_SIGNALS = (
    "요양", "복지센타", "복지센터", "사회참여형", "국민취업지원 연계형", "국취연계형",
    "농협", "관광공사", "식음료", "외식", "호텔", "뷰티", "패션", "조리", "간호",
)
WORK24_METRO_OR_REMOTE = ("서울", "경기", "인천", "수도권", "지역무관")


def _extract_work24_deadline(text: str) -> tuple[str, str]:
    dday_m = re.search(r"마감\s*(D-\d+)", text)
    m_period = re.search(r"모집기간\s*\d{2}-\d{2}-\d{2}\s*~\s*(\d{2})-(\d{2})-(\d{2})", text)
    iso = f"20{m_period.group(1)}-{m_period.group(2)}-{m_period.group(3)}" if m_period else ""
    if iso and dday_m:
        return f"마감 {iso} ({dday_m.group(1)})", iso
    if iso:
        return f"마감 {iso}", iso
    if dday_m:
        return f"마감 {dday_m.group(1)}", ""
    return "모집중", ""


class Work24Source(BaseSource):
    source_id = "work24"
    source_name = "미래내일 일경험(고용24)"
    source_group = "work24"

    @staticmethod
    def parse_program_html(
        html: str,
        seen_records: list,
        seen_urls: set,
        limit: int = 12,
    ) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []
        seen_prgm_ids: set[str] = set()

        # 각 프로그램 카드 내부에 fn_bkmk('PG00...', ...) 또는 fn_apply('PG00...', ...) 존재
        for el in soup.select("[onclick*='PG00']"):
            if len(collected) >= limit:
                break
            onclick = str(el.get("onclick") or "")
            id_m = re.search(r"'(PG\d+)'", onclick)
            if not id_m:
                continue
            prgm_id = id_m.group(1)
            if prgm_id in seen_prgm_ids:
                continue
            seen_prgm_ids.add(prgm_id)

            card = (
                el.find_parent("li")
                or el.find_parent("div", class_=re.compile(r"card|item|box", re.I))
                or el.parent
            )
            if not card:
                continue
            raw_text = clean_board_title(card.get_text(" ", strip=True)).replace("\u200b", "")
            if len(raw_text) < 12:
                continue

            low = raw_text.lower()
            if any(bad in low for bad in WORK24_DROP_SIGNALS):
                continue

            # 지역/유형 추출
            prgm_type = "프로젝트형" if "프로젝트형" in raw_text else ("인턴형" if "인턴형" in raw_text else "일경험")
            loc_m = re.search(r"지역\s*([가-힣]+)", raw_text)
            loc = loc_m.group(1) if loc_m else ""
            job_m = re.search(r"직무\s*([가-힣a-zA-Z&·/]+)", raw_text)
            job_cat = job_m.group(1) if job_m else ""

            is_metro_or_remote = any(r in (loc + " " + raw_text) for r in WORK24_METRO_OR_REMOTE)
            is_target_job = any(kw in f"{job_cat} {raw_text}".lower() for kw in WORK24_TARGET_JOBS)
            if not (is_metro_or_remote and is_target_job):
                continue

            # 카드 제목 정제
            title_el = card.select_one(".tit, .title, strong.subject, h3, h4, a.tit")
            if title_el:
                title = clean_board_title(title_el.get_text(" ", strip=True))
            else:
                m_t = re.search(r"(?:찜\s+)(.+?)(?:\s+직무\s)", raw_text)
                title = clean_board_title(m_t.group(1)) if m_t else raw_text[:80]
            title = title.replace("\u200b", "").strip()
            if len(title) < 5:
                continue

            deadline_str, iso_date = _extract_work24_deadline(raw_text)
            link = f"{WORK24_YW_LIST_URL}?prgmId={prgm_id}"

            record = build_dedupe_record(title, link, iso_date)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            cat = "반도체/공정" if any(k in low for k in ("반도체", "패키징", "웨이퍼", "공정")) else "장비/현장"
            tags = [t for t in ("미래내일일경험", prgm_type, job_cat[:14], loc[:10]) if t]

            collected.append(
                {
                    "id": stable_id("work24", f"{prgm_id}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "now_2nd",
                    "eligibilityTag": "open_2nd",
                    "benefitTag": "정부수당 · 일경험",
                    "sourceGroup": "work24",
                    "category": cat,
                    "title": f"[미래내일·{prgm_type}] {title}",
                    "source": "고용노동부 미래내일 일경험",
                    "tags": tags,
                    "deadline": deadline_str,
                    "summary": (
                        f"[미래내일 일경험 · {prgm_type}] 직무: {job_cat or '전공/기획'} · "
                        f"지역: {loc or '지역무관'} · 대학 재학생 참여 가능 정부지원 프로그램."
                    )[:155],
                    "url": link,
                    "_sort_date": iso_date,
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        seen_records: list = []
        seen_urls: set = set()
        res = session.get(WORK24_YW_LIST_URL, timeout=HTTP_TIMEOUT)
        res.raise_for_status()
        ensure_response_encoding(res)
        items = self.parse_program_html(res.text, seen_records, seen_urls)
        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=True,
            items=items,
            note=f"미래내일 {len(items)}건",
        )
