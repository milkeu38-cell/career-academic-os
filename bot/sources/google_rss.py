from __future__ import annotations

import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import requests

from config import HARD_SPAM_KEYWORDS, KST, MUST_MATCH_ANY, SEARCH_QUERIES
from dedupe import build_dedupe_record, is_duplicate_record, safe_http_url, stable_id
from scoring import strip_control_chars
from sources.base import HTTP_TIMEOUT, BaseSource, SourceResult, clean_html, polite_sleep


def parse_pub_date(date_str: str):
    try:
        dt = parsedate_to_datetime(date_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        dt_kst = dt.astimezone(KST)
        return dt_kst, dt_kst.strftime("%Y-%m-%d")
    except Exception:
        return None, "최근 게시"


class GoogleRssSource(BaseSource):
    source_id = "google_rss"
    source_name = "Google 뉴스 RSS"
    source_group = "news"

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        collected: list[dict] = []
        seen_records: list = []
        seen_urls: set = set()
        stats = {"spam": 0, "no_career_kw": 0, "duplicate": 0, "old": 0}
        ok_queries = 0

        for idx, q_info in enumerate(SEARCH_QUERIES):
            if idx > 0:
                polite_sleep(0.08)
            query = q_info["query"]
            category = q_info["category"]
            default_tags = q_info["default_tags"]
            days = q_info["days"]
            limit = q_info.get("limit", 5)

            encoded_q = urllib.parse.quote(f"{query} when:{days}d")
            url = f"https://news.google.com/rss/search?q={encoded_q}&hl=ko&gl=KR&ceid=KR:ko"
            cutoff_date = datetime.now(KST) - timedelta(days=days)
            part: list[dict] = []
            try:
                res = session.get(url, timeout=HTTP_TIMEOUT)
                res.raise_for_status()
                root = ET.fromstring(res.content)
                ok_queries += 1
                for item in root.findall("./channel/item"):
                    raw_title = strip_control_chars((item.findtext("title") or "").strip())
                    link = safe_http_url((item.findtext("link") or "").strip())
                    if not link:
                        continue
                    dt, pub_date = parse_pub_date(item.findtext("pubDate") or "")
                    desc = clean_html(item.findtext("description") or "")
                    source, title = "뉴스", raw_title
                    if " - " in raw_title:
                        title, source = [p.strip() for p in raw_title.rsplit(" - ", 1)]

                    full_text = f"{title} {source} {desc}"
                    if dt and dt < cutoff_date:
                        stats["old"] += 1
                        continue
                    if any(bad in full_text for bad in HARD_SPAM_KEYWORDS):
                        stats["spam"] += 1
                        continue
                    if not any(good in full_text for good in MUST_MATCH_ANY):
                        stats["no_career_kw"] += 1
                        continue
                    record = build_dedupe_record(title, link, pub_date)
                    if is_duplicate_record(record, seen_records, seen_urls):
                        stats["duplicate"] += 1
                        continue

                    seen_records.append(record)
                    if record["url"]:
                        seen_urls.add(record["url"])
                    summary = (
                        desc
                        if (desc and len(desc) > 25 and desc[:18] != title[:18])
                        else f"[{source}]에서 보도된 {category} 관련 최신 소식입니다. 원문에서 상세 일정을 확인하세요."
                    )
                    part.append(
                        {
                            "id": stable_id("news", f"{record['url']}|{record['norm']}"),
                            "source_type": "news",
                            "sourceGroup": "news",
                            "title": title,
                            "source": source,
                            "category": category,
                            "tags": list(default_tags) + ["뉴스기사"],
                            "deadline": f"보도 {pub_date}",
                            "summary": summary,
                            "url": link,
                            "_sort_date": pub_date,
                        }
                    )
                    if len(part) >= limit:
                        break
            except Exception as exc:
                if verbose:
                    print(f"  [!] 뉴스 수집 오류 ({category}): {type(exc).__name__}")
            collected.extend(part)

        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=ok_queries > 0,
            items=collected,
            note=f"쿼리 {ok_queries}/{len(SEARCH_QUERIES)} 성공 → {len(collected)}건",
            error="" if ok_queries > 0 else "Google RSS 전체 조회 실패",
            stats=stats,
        )
