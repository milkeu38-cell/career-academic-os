import argparse
import json
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from config import (
    ACCRED_KEYWORDS,
    ALERT_STATE_FILE,
    CRITICAL_25_SCHOOL_KEYWORDS,
    DISCORD_WEBHOOK_URL,
    GEMINI_API_KEY,
    HARD_SPAM_KEYWORDS,
    KST,
    MUST_MATCH_ANY,
    NOTICE_CAREER_KEYWORDS,
    OFFICIAL_PORTALS,
    OUTPUT_JSON,
    SCHOOL_IGNORE_KEYWORDS,
    SEARCH_QUERIES,
    SEJONG_BOARDS,
    VERSION,
)
from dedupe import (
    build_dedupe_record,
    canonical_url,
    is_duplicate_record,
    safe_http_url,
    stable_id,
)
from scoring import (
    score_batch_with_gemini,
    score_item_locally,
    strip_control_chars,
)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def build_http_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(
        total=2,
        backoff_factor=0.6,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET",),
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers.update({
        "User-Agent": f"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (SejongCareerBot/{VERSION})",
    })
    return session


def clean_html(raw_html: str) -> str:
    if not raw_html:
        return ""
    text = BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)
    text = strip_control_chars(re.sub(r"\s+", " ", text).strip())
    return text[:140] + ("..." if len(text) > 140 else "")


def clean_board_title(raw: str) -> str:
    title = strip_control_chars(re.sub(r"\s+", " ", raw).strip())
    title = re.sub(r"^(?:공지|필독|새글|NEW|Notice)\s+", "", title, flags=re.I).strip()
    title = re.sub(r"\s*(?:새글|NEW|첨부파일)\s*$", "", title, flags=re.I).strip()
    return title


def parse_pub_date(date_str: str):
    try:
        dt = parsedate_to_datetime(date_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        dt_kst = dt.astimezone(KST)
        return dt_kst, dt_kst.strftime("%Y-%m-%d")
    except Exception:
        return None, "최근 게시"


def extract_board_date(anchor) -> tuple[str, str]:
    for parent_tag, attrs in (("tr", {}), ("li", {}), ("div", {"class": re.compile(r"b-title|row|item|list", re.I)})):
        node = anchor.find_parent(parent_tag, attrs=attrs)
        if node:
            m = re.search(r"(20\d{2})[-./](\d{2})[-./](\d{2})", node.get_text(" "))
            if m:
                iso = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                return f"게시 {iso}", iso
    return "학과 게시", ""


def has_critical_25_kw(title: str) -> bool:
    t_low = title.lower()
    return any(kw.lower() in t_low for kw, _, _ in CRITICAL_25_SCHOOL_KEYWORDS)


def fetch_sejong_boards(session: requests.Session, verbose: bool = False) -> tuple[list, str]:
    matched_items, seen_records, seen_urls, summary_parts = [], [], set(), []

    for board in SEJONG_BOARDS:
        b_name, b_url, mode, limit = board["name"], board["url"], board["mode"], board["limit"]
        scanned, passed, deduped = 0, 0, 0

        try:
            res = session.get(b_url, timeout=12)
            res.raise_for_status()
            if "charset=" not in (res.headers.get("Content-Type") or "").lower():
                res.encoding = res.apparent_encoding or "utf-8"
            soup = BeautifulSoup(res.text, "html.parser")

            candidates = soup.select("table tbody tr a, .b-title-box a, .board-list a")
            if not candidates:
                candidates = [
                    a for a in soup.find_all("a", href=True)
                    if any(k in a.get("href", "") for k in ("articleNo", "mode=view", "seq="))
                ]

            for a in candidates:
                if passed >= limit:
                    break
                title = clean_board_title(a.get_text(" ", strip=True))
                if len(title) < 5:
                    continue

                href = (a.get("href") or "").strip()
                link = b_url if (not href or href.startswith("#") or href.lower().startswith("javascript")) else safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
                date_str, iso_date = extract_board_date(a)

                record = build_dedupe_record(title, link if link != b_url else "", iso_date)
                if is_duplicate_record(record, seen_records, seen_urls):
                    deduped += 1
                    continue

                scanned += 1
                is_crit = has_critical_25_kw(title)

                if mode == "notice" and not is_crit:
                    if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS):
                        continue
                    if not any(kw in title for kw in NOTICE_CAREER_KEYWORDS):
                        continue
                elif mode == "accreditation" and not is_crit:
                    if not any(kw in title for kw in ACCRED_KEYWORDS):
                        continue
                elif mode == "employment" and not is_crit:
                    if any(ig in title for ig in ("분실물", "셔틀", "주차", "단수", "정전")):
                        continue

                seen_records.append(record)
                if record["url"]:
                    seen_urls.add(record["url"])

                tag_label = {"employment": "홍보/취업", "accreditation": "공학인증", "notice": "학과공지"}[mode]
                tags = [tag_label, "자동수집"] + (["25핵심"] if is_crit else [])
                matched_items.append({
                    "id": stable_id(f"aixee-{mode}", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "school",
                    "title": title,
                    "source": b_name,
                    "category": "교내/연구",
                    "tags": tags,
                    "deadline": date_str,
                    "summary": f"{'[25학번 핵심 확인] ' if is_crit else ''}[{b_name}] 게시판에서 자동 수집된 교내 공지/취업 정보입니다.",
                    "url": link,
                })
                passed += 1

            short = b_name.replace("세종대 ", "")
            summary_parts.append(f"{short} {scanned}→{passed}건" + (f"(중복{deduped})" if verbose and deduped else ""))
        except Exception as e:
            summary_parts.append(f"{b_name.replace('세종대 ', '')} 오류({type(e).__name__})")

    info = " | ".join(summary_parts)
    print(f"🏫 {info}")
    return matched_items, info


def fetch_google_rss(session: requests.Session, query: str, category: str, default_tags: list, days: int, stats: dict, seen_records: list, seen_urls: set, limit: int = 5) -> list:
    encoded_q = urllib.parse.quote(f"{query} when:{days}d")
    url = f"https://news.google.com/rss/search?q={encoded_q}&hl=ko&gl=KR&ceid=KR:ko"
    collected = []
    cutoff_date = datetime.now(KST) - timedelta(days=days)

    try:
        res = session.get(url, timeout=12)
        res.raise_for_status()
        root = ET.fromstring(res.content)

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

            summary = desc if (desc and len(desc) > 25 and desc[:18] != title[:18]) else f"[{source}]에서 보도된 {category} 관련 최신 소식입니다. 원문에서 상세 모집 일정을 확인하세요."
            collected.append({
                "id": stable_id("news", f"{record['url']}|{record['norm']}"),
                "source_type": "news",
                "title": title,
                "source": source,
                "category": category,
                "tags": list(default_tags) + ["뉴스기사"],
                "deadline": f"보도 {pub_date}",
                "summary": summary,
                "url": link,
                "_sort_date": pub_date,
            })
            if len(collected) >= limit:
                break
    except Exception as e:
        print(f"  [!] 뉴스 수집 오류 ({category}): {type(e).__name__}")

    return collected


def load_alerted_ids() -> list:
    if not ALERT_STATE_FILE.exists():
        return []
    try:
        data = json.loads(ALERT_STATE_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def save_alerted_ids(ids: list):
    try:
        ALERT_STATE_FILE.write_text(json.dumps(ids[-200:], ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def send_discord_alert(high_items: list, dry_run: bool = False):
    if not DISCORD_WEBHOOK_URL or not high_items or dry_run:
        return
    alerted = load_alerted_ids()
    fresh = [it for it in high_items if it.get("id") not in set(alerted)]
    if not fresh:
        print("🔔 Discord: 신규 강력 추천 공고 없음 (중복 알림 생략)")
        return

    lines, sent_ids = ["🔔 **[Sejong Career OS] 신규 70점+ 강력 추천 공고!**\n"], []
    for item in fresh[:6]:
        title = (item.get("title", "")).replace("[", "(").replace("]", ")")[:85]
        reason = (item.get("match_reason", "")).replace("[", "(").replace("]", ")")[:90]
        url = safe_http_url(item.get("url", ""))
        chunk = f"• **[{item['match_score']}점 · {item['category']}]** {title}\n  └ {reason}" + (f" | [보기]({url})" if url else "")
        if sum(len(x) for x in lines) + len(chunk) + 2 > 1950:
            break
        lines.append(chunk)
        sent_ids.append(item["id"])

    if not sent_ids:
        return
    try:
        res = requests.post(DISCORD_WEBHOOK_URL, json={"content": "\n".join(lines)}, timeout=10)
        if res.ok:
            save_alerted_ids(alerted + sent_ids)
            print(f"🔔 Discord 알림 발송 완료: {len(sent_ids)}건")
        else:
            print(f"  [!] Discord 응답 오류: HTTP {res.status_code}")
    except Exception as e:
        print(f"  [!] Discord 발송 예외: {type(e).__name__}")


def parse_args():
    parser = argparse.ArgumentParser(description=f"Sejong Career OS Crawler v{VERSION}")
    parser.add_argument("--no-gemini", action="store_true", help="로컬 채점만 사용")
    parser.add_argument("--no-discord", action="store_true", help="Discord 웹훅 발송 생략")
    parser.add_argument("--dry-run", action="store_true", help="JSON 저장/알림 없이 미리보기")
    parser.add_argument("--verbose", action="store_true", help="세부 로그 출력")
    return parser.parse_args()


def main():
    args = parse_args()
    print("=" * 68)
    print(f"🚀 Sejong Career OS 통합 수집 봇 (v{VERSION}: 모듈화 + 날짜근접 중복압축)")
    print("=" * 68)

    session = build_http_session()
    school_items, school_info = fetch_sejong_boards(session, verbose=args.verbose)

    news_items, seen_news_records, seen_news_urls = [], [], set()
    stats = {"spam": 0, "no_career_kw": 0, "duplicate": 0, "old": 0}
    for q_info in SEARCH_QUERIES:
        news_items.extend(fetch_google_rss(session, q_info["query"], q_info["category"], q_info["default_tags"], q_info["days"], stats, seen_news_records, seen_news_urls, limit=5))

    dynamic_items = school_items + news_items
    used_ai, used_model = (False, "")
    if not args.no_gemini and GEMINI_API_KEY:
        used_ai, used_model = score_batch_with_gemini(session, dynamic_items, verbose=args.verbose)

    scoring_mode = f"Gemini AI ({used_model}) + 가드레일" if used_ai else f"로컬 스마트 채점 v{VERSION}"
    if not used_ai:
        for it in dynamic_items:
            s, reason, signals = score_item_locally(it)
            it["match_score"], it["match_tier"], it["match_reason"] = s, ("high" if s >= 70 else "explore"), reason
            if signals["crit_hits"] and "25핵심" not in it["tags"]:
                it["tags"].append("25핵심")

    school_items.sort(key=lambda x: (x.get("match_score", 0), x.get("deadline", "")), reverse=True)
    news_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    for item in news_items:
        item.pop("_sort_date", None)

    high_cnt = sum(1 for x in dynamic_items if x.get("match_tier") == "high")
    explore_cnt = sum(1 for x in dynamic_items if x.get("match_tier") == "explore")
    crit_cnt = sum(1 for x in school_items if "25핵심" in x.get("tags", []))

    output_data = {
        "updated_at": f"{datetime.now(KST).strftime('%Y-%m-%d %H:%M')} ({scoring_mode} · 🔥강력추천 {high_cnt} · 🗂️참고보관 {explore_cnt})",
        "scoring_mode": scoring_mode,
        "school_scan_info": school_info,
        "school_board_url": "https://dept.sejong.ac.kr/aixee/intro/premployment.do",
        "items": OFFICIAL_PORTALS + school_items + news_items,
    }

    if args.verbose or args.dry_run:
        print("\n[점수 미리보기 — 교내]")
        for it in school_items[:12]:
            print(f"  {it['match_score']:>2}점 [{it['match_tier']:<7}] {it['title'][:58]}")
        print("\n[점수 미리보기 — 뉴스]")
        for it in news_items[:12]:
            print(f"  {it['match_score']:>2}점 [{it['match_tier']:<7}] {it['title'][:58]}")
        print()

    if not args.dry_run:
        OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT_JSON.write_text(json.dumps(output_data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"💾 저장 완료: {OUTPUT_JSON}")
    else:
        print("🧪 DRY-RUN 모드: 파일 저장 및 알림 생략")

    print("-" * 68)
    print(f"🧠 채점: {scoring_mode} | 필터차단: 스팸 {stats['spam']} · 무관 {stats['no_career_kw']} · 중복 {stats['duplicate']} · 기간만료 {stats['old']}")
    print(f"✅ 집계: 공식 {len(OFFICIAL_PORTALS)} | 교내3대게시판 {len(school_items)}(25핵심 {crit_cnt}) | 뉴스 {len(news_items)} (🔥70+: {high_cnt}, 🗂️<70: {explore_cnt})")
    print("=" * 68)

    if not args.no_discord:
        send_discord_alert([x for x in dynamic_items if x.get("match_tier") == "high"], dry_run=args.dry_run)


if __name__ == "__main__":
    main()