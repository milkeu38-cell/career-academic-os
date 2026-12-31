from __future__ import annotations

import re

import requests
from bs4 import BeautifulSoup

from config import UST_BASE_URL, UST_BOARDS, UST_INTERN_GUIDE_URL
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, stable_id
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    extract_board_date,
    polite_sleep,
)

UST_ALLOW_KWS = (
    "인턴십", "연구인턴", "인턴", "학부", "공개 강좌", "alpha class",
    "하계", "동계", "설명회", "오픈", "모집", "캠프", "young scientist",
)
UST_DROP_KWS = (
    "합격자 발표", "면접전형", "전문교수", "외국인 유학생", "성희롱", "재입학", "결산", "채용공고(행정)",
)


class UstSource(BaseSource):
    source_id = "ust"
    source_name = "UST 연구인턴십·공지"
    source_group = "ust"

    @staticmethod
    def parse_bbs_html(
        html: str,
        board: dict,
        seen_records: list,
        seen_urls: set,
    ) -> list[dict]:
        b_name = board["name"]
        b_url = board["url"]
        bbs_id = board.get("bbs_id", "")
        limit = int(board.get("limit", 8))

        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []

        for tr in soup.select("table tbody tr"):
            if len(collected) >= limit:
                break
            a = tr.find("a")
            if not a:
                continue
            title = clean_board_title(a.get_text(" ", strip=True))
            if len(title) < 5:
                continue
            t_low = title.lower()
            if any(bad in t_low for bad in UST_DROP_KWS):
                continue
            if not any(kw in t_low for kw in UST_ALLOW_KWS):
                continue

            onclick = str(a.get("onclick") or "")
            ntt_m = re.search(r"fn_search_detail\(['\"]([^'\"]+)['\"]\)", onclick)
            if ntt_m and bbs_id:
                link = f"{UST_BASE_URL}/bbs/{bbs_id}/view.do?nttId={ntt_m.group(1)}"
            else:
                link = b_url

            date_str, iso_date = extract_board_date(a)
            record = build_dedupe_record(title, link, iso_date)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            is_intern = any(k in t_low for k in ("인턴십", "연구인턴", "인턴"))
            collected.append(
                {
                    "id": stable_id("ust", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "now_2nd",
                    "eligibilityTag": "public_intern" if is_intern else "open_2nd",
                    "benefitTag": "출연연 연구인턴" if is_intern else "UST 공개프로그램",
                    "sourceGroup": "ust",
                    "category": "교내/연구",
                    "title": f"[UST] {title}",
                    "source": b_name,
                    "tags": ["UST공식", "출연연연구인턴" if is_intern else "공개강좌/모집"],
                    "deadline": date_str if iso_date else "공지 확인",
                    "summary": (
                        f"[{b_name}] 정부출연연구소(UST) 연구인턴십 및 공개 학부 프로그램 공지입니다."
                    ),
                    "url": link,
                    "_sort_date": iso_date,
                }
            )
        return collected

    @staticmethod
    def check_intern_guide_html(html: str) -> dict | None:
        soup = BeautifulSoup(html, "html.parser")
        main = soup.select_one("#contents, .contents, main, #sub_content") or soup
        text = clean_board_title(main.get_text(" ", strip=True))
        m_period = re.search(r"(202[6-9]\s*(?:하계|동계|여름|겨울)[^.]{0,60}모집[^.]{0,40})", text)
        if not m_period:
            return None
        snippet = m_period.group(1)
        dates = re.findall(r"20\d{2}[-./]\d{1,2}[-./]\d{1,2}", snippet)
        return {
            "id": stable_id("ust-guide", snippet),
            "source_type": "official",
            "stage_fit": "now_2nd",
            "eligibilityTag": "public_intern",
            "benefitTag": "연구수당 · 출연연",
            "sourceGroup": "ust",
            "category": "교내/연구",
            "title": f"[UST 연구인턴십] {snippet[:72]}",
            "source": "UST 연구인턴십 안내",
            "tags": ["UST인턴십", "출연연방학실습", "실시간감시"],
            "deadline": f"마감 {dates[-1]}" if dates else "모집일정 확인",
            "summary": f"[UST 공식 안내 페이지] {snippet[:135]}",
            "url": UST_INTERN_GUIDE_URL,
            "_sort_date": dates[-1].replace(".", "-").replace("/", "-") if dates else "",
        }

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        notes: list[str] = []
        ok_count = 0

        for idx, board in enumerate(UST_BOARDS):
            if idx > 0:
                polite_sleep()
            try:
                res = session.get(board["url"], timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                ensure_response_encoding(res)
                items = self.parse_bbs_html(res.text, board, seen_records, seen_urls)
                collected.extend(items)
                ok_count += 1
                notes.append(f"{board['name']} {len(items)}건")
            except Exception as exc:
                notes.append(f"{board['name']} 오류({type(exc).__name__})")

        polite_sleep()
        try:
            res_g = session.get(UST_INTERN_GUIDE_URL, timeout=HTTP_TIMEOUT)
            res_g.raise_for_status()
            ensure_response_encoding(res_g)
            guide_item = self.check_intern_guide_html(res_g.text)
            if guide_item:
                rec = build_dedupe_record(guide_item["title"], guide_item["url"], guide_item.get("_sort_date", ""))
                if not is_duplicate_record(rec, seen_records, seen_urls):
                    collected.append(guide_item)
            ok_count += 1
        except Exception as exc:
            notes.append(f"인턴가이드 오류({type(exc).__name__})")

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_count > 0,
            items=collected,
            note=" | ".join(notes),
            error="" if ok_count > 0 else "UST 조회 실패",
        )
