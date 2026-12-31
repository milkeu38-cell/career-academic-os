from __future__ import annotations

import urllib.parse

import requests
from bs4 import BeautifulSoup

from config import KSA_NOTICE_URL
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from scoring import is_incumbent_only
from sources.base import (
    HTTP_TIMEOUT,
    BaseSource,
    SourceResult,
    clean_board_title,
    ensure_response_encoding,
    extract_board_date,
)

KSA_ALLOW_KWS = (
    "품질", "iso", "표준", "인증", "6시그마", "취업", "훈련", "양성과정",
    "교육", "아카데미", "세미나", "설명회", "무료", "국비", "청년", "대학생", "ks",
)
KSA_DROP_KWS = (
    "회의록", "입찰", "용역", "정기총회", "임원", "그룹웨어 개발자", "프론트엔드",
    "백엔드", "풀스택", "게임", "k-굿즈", "웹개발", "앱개발",
)


class KsaSource(BaseSource):
    source_id = "ksa"
    source_name = "한국표준협회(KSA)"
    source_group = "ksa"

    @staticmethod
    def parse_notice_html(
        html: str,
        base_url: str,
        seen_records: list,
        seen_urls: set,
        limit: int = 8,
    ) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        collected: list[dict] = []

        for tr in soup.select("table tbody tr"):
            if len(collected) >= limit:
                break
            a = tr.find("a", href=True)
            if not a:
                continue
            title = clean_board_title(a.get_text(" ", strip=True))
            if len(title) < 5:
                continue
            t_low = title.lower()
            if any(bad in t_low for bad in KSA_DROP_KWS):
                continue
            if not any(kw in t_low for kw in KSA_ALLOW_KWS):
                continue
            if is_incumbent_only({"title": title, "summary": "", "tags": []}):
                continue

            href = (a.get("href") or "").strip()
            link = (
                base_url
                if (not href or href.startswith("#") or href.lower().startswith("javascript"))
                else safe_http_url(urllib.parse.urljoin(base_url, href), fallback=base_url)
            )
            date_str, iso_date = extract_board_date(a)

            record = build_dedupe_record(title, link if link != base_url else "", iso_date)
            if is_duplicate_record(record, seen_records, seen_urls):
                continue
            seen_records.append(record)
            if record["url"]:
                seen_urls.add(record["url"])

            is_training = any(k in t_low for k in ("훈련", "양성과정", "취업", "국비"))
            collected.append(
                {
                    "id": stable_id("ksa", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official",
                    "stage_fit": "future_jd" if is_training else "now_2nd",
                    "eligibilityTag": "upper_3rd_plus" if is_training else "open_2nd",
                    "benefitTag": "품질/ISO 교육" if is_training else "표준/품질 공지",
                    "sourceGroup": "ksa",
                    "category": "장비/현장",
                    "title": f"[KSA] {title}",
                    "source": "한국표준협회(KSA)",
                    "tags": ["KSA공식", "품질/ISO", "표준인증"],
                    "deadline": date_str if iso_date else "공지 확인",
                    "summary": "[한국표준협회(KSA)] 품질경영·ISO·KS표준·취업연계 교육 공지사항입니다.",
                    "url": link,
                    "_sort_date": iso_date,
                }
            )
        return collected

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        seen_records: list = []
        seen_urls: set = set()
        res = session.get(KSA_NOTICE_URL, timeout=HTTP_TIMEOUT)
        res.raise_for_status()
        ensure_response_encoding(res)
        items = self.parse_notice_html(res.text, KSA_NOTICE_URL, seen_records, seen_urls)
        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=True,
            items=items,
            note=f"KSA 공지 {len(items)}건",
        )
