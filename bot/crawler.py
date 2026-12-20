import argparse
import json
import os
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
    ACCRED_KEYWORDS, ALERT_STATE_FILE, CRITICAL_25_SCHOOL_KEYWORDS,
    DISCORD_WEBHOOK_URL, GEMINI_API_KEY, HARD_SPAM_KEYWORDS, IDEC_BOARDS,
    KANC_BOARDS, KST, MUST_MATCH_ANY, NOTICE_CAREER_KEYWORDS, OFFICIAL_PORTALS,
    OUTPUT_JSON, SARAMIN_ACCESS_KEY, SARAMIN_API_URL, SARAMIN_ATTRIBUTION,
    SARAMIN_ATTRIBUTION_URL, SARAMIN_OUTPUT_JSON, SARAMIN_QUERIES,
    SCHOOL_IGNORE_KEYWORDS, SEARCH_QUERIES, SEJONG_BOARDS,
    SEJONG_JOB_ALLOW_KEYWORDS, SEJONG_JOB_IGNORE_KEYWORDS, VERSION,
)
from dedupe import build_dedupe_record, canonical_url, is_duplicate_record, safe_http_url, stable_id
from scoring import classify_stage_fit, score_batch_with_gemini, score_item_locally, strip_control_chars

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

SEJONG_JOB_STRONG_ENG = (
    "반도체", "전자", "전기", "설비", "장비", "공정", "신뢰성", "계측",
    "광학", "전장", "배터리", "fse", "fae", "tse", "cqe", "scm", "ips",
    "엔지니어", "hw", "rf", "기술영업", "고객품질", "기술구매", "규격", "인증",
)


def atomic_write_json(path, payload: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp_path, path)


def mask_secret(text: str, secret: str) -> str:
    clean = strip_control_chars(str(text or ""))
    if secret and secret in clean:
        clean = clean.replace(secret, "***")
    return clean


def build_http_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(total=2, backoff_factor=0.6, status_forcelist=(429, 500, 502, 503, 504), allowed_methods=("GET",))
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers.update({"User-Agent": f"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (SejongCareerBot/{VERSION})"})
    return session


def clean_html(raw_html: str) -> str:
    if not raw_html:
        return ""
    text = BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)
    text = strip_control_chars(re.sub(r"\s+", " ", text).strip())
    return text[:140] + ("..." if len(text) > 140 else "")


def clean_board_title(raw: str) -> str:
    title = strip_control_chars(re.sub(r"\s+", " ", (raw or "").replace("\ufeff", "")).strip())
    title = re.sub(r"^(?:공지|필독|새글|NEW|Notice)\s+", "", title, flags=re.I).strip()
    return re.sub(r"\s*(?:새글|NEW|첨부파일)\s*$", "", title, flags=re.I).strip()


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
    tag_map = {"employment": "홍보/취업", "accreditation": "공학인증", "notice": "학과공지", "sejong_job": "본교취업"}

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
                candidates = [a for a in soup.find_all("a", href=True) if any(k in a.get("href", "") for k in ("articleNo", "mode=view", "seq="))]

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
                    if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS) or not any(kw in title for kw in NOTICE_CAREER_KEYWORDS):
                        continue
                elif mode == "accreditation" and not is_crit:
                    if not any(kw in title for kw in ACCRED_KEYWORDS):
                        continue
                elif mode == "employment" and not is_crit:
                    if any(ig in title for ig in ("분실물", "셔틀", "주차", "단수", "정전")):
                        continue
                elif mode == "sejong_job" and not is_crit:
                    t_low = title.lower()
                    if any(ig in title for ig in SCHOOL_IGNORE_KEYWORDS + ["자주 묻는 질문", "교내 행정인력"]):
                        continue
                    has_strong_eng = any(k in t_low for k in SEJONG_JOB_STRONG_ENG)
                    if not has_strong_eng and any(ig in title for ig in SEJONG_JOB_IGNORE_KEYWORDS):
                        continue
                    if not any(kw.lower() in t_low for kw in SEJONG_JOB_ALLOW_KEYWORDS):
                        continue

                seen_records.append(record)
                if record["url"]:
                    seen_urls.add(record["url"])
                tags = [tag_map.get(mode, "교내"), "자동수집"] + (["25핵심"] if is_crit else [])
                matched_items.append({
                    "id": stable_id(f"aixee-{mode}", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "school", "title": title, "source": b_name, "category": "교내/연구",
                    "tags": tags, "deadline": date_str,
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


def fetch_idec_courses(session: requests.Session, verbose: bool = False) -> list:
    collected, seen_records, seen_urls, part_logs = [], [], set(), []
    for board in IDEC_BOARDS:
        b_name, b_url, limit = board["name"], board["url"], board["limit"]
        kept = 0
        try:
            res = session.get(b_url, timeout=12)
            res.raise_for_status()
            if "charset=" not in (res.headers.get("Content-Type") or "").lower():
                res.encoding = res.apparent_encoding or "utf-8"
            soup = BeautifulSoup(res.text, "html.parser")

            for tr in soup.select("table tr"):
                if kept >= limit:
                    break
                cols = tr.find_all("td")
                if len(cols) < 5:
                    continue
                status_text = clean_board_title(cols[-1].get_text(" ", strip=True))
                if not any(ok in status_text for ok in ("신청중", "준비중", "접수중")):
                    continue
                title = clean_board_title(cols[2].get_text(" ", strip=True))
                if len(title) < 4:
                    continue
                anchor = cols[2].find("a", href=True) or tr.find("a", href=True)
                href = (anchor.get("href") or "").strip() if anchor else ""
                link = b_url if (not href or href.startswith("#") or href.lower().startswith("javascript")) else safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
                campus = clean_board_title(cols[0].get_text(" ", strip=True))[:24]
                method = clean_board_title(cols[1].get_text(" ", strip=True))[:24]
                date_col = clean_board_title(cols[3].get_text(" ", strip=True))
                dates = re.findall(r"20\d{2}-\d{2}-\d{2}", date_col)

                record = build_dedupe_record(title, link if link != b_url else "", dates[-1] if dates else "")
                if is_duplicate_record(record, seen_records, seen_urls):
                    continue
                seen_records.append(record)
                if record["url"]:
                    seen_urls.add(record["url"])

                tags = [t for t in ("IDEC실시간", "2학년도전", status_text, campus, method) if t]
                collected.append({
                    "id": stable_id("idec", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official", "stage_fit": "now_2nd", "category": "반도체/공정",
                    "title": f"[IDEC] {title}", "source": "IDEC 실무강좌",
                    "tags": tags, "deadline": f"{status_text} · ~{dates[-1]}" if dates else status_text,
                    "summary": f"[{b_name}] {campus} · {method} 실시간 모집 강좌 ({date_col[:65]})",
                    "url": link, "_sort_date": dates[-1] if dates else "",
                })
                kept += 1
            part_logs.append(f"{b_name} {kept}건")
        except Exception as e:
            part_logs.append(f"{b_name} 오류({type(e).__name__})")

    print(f"🎓 {' | '.join(part_logs)}")
    return collected


def fetch_kanc_courses(session: requests.Session, verbose: bool = False) -> list:
    """한국나노기술원(KANC, 수원 광교) 교육 공지 게시판 실시간 수집 (마감 공지 제외)."""
    collected, seen_records, seen_urls, part_logs = [], [], set(), []
    allow_kws = ("교육", "오픈팹", "실습", "모집", "일정", "경진대회", "세미나", "특강", "아카데미", "장비")
    closed_kws = ("[마감]", "(마감)", "모집마감", "접수마감", "모집 마감", "접수 마감", "합격자 발표", "선발 결과")

    for board in KANC_BOARDS:
        b_name, b_url, limit = board["name"], board["url"], board["limit"]
        kept = 0
        try:
            res = session.get(b_url, timeout=12)
            res.raise_for_status()
            if "charset=" not in (res.headers.get("Content-Type") or "").lower():
                res.encoding = res.apparent_encoding or "utf-8"
            soup = BeautifulSoup(res.text, "html.parser")
            candidates = soup.select("table tbody tr a, .board-list a, .list_table a")
            if not candidates:
                candidates = [a for a in soup.find_all("a", href=True) if any(k in a.get("href", "") for k in ("mode=view", "cid=", "nttId="))]

            for a in candidates:
                if kept >= limit:
                    break
                title = clean_board_title(a.get_text(" ", strip=True))
                if len(title) < 6:
                    continue
                if any(ck in title for ck in closed_kws):
                    continue
                if not any(ak in title for ak in allow_kws):
                    continue
                href = (a.get("href") or "").strip()
                link = b_url if (not href or href.startswith("#") or href.lower().startswith("javascript")) else safe_http_url(urllib.parse.urljoin(b_url, href), fallback=b_url)
                date_str, iso_date = extract_board_date(a)

                record = build_dedupe_record(title, link if link != b_url else "", iso_date)
                if is_duplicate_record(record, seen_records, seen_urls):
                    continue
                seen_records.append(record)
                if record["url"]:
                    seen_urls.add(record["url"])

                tags = ["KANC실시간", "2학년도전", "수도권광교"]
                if "오픈팹" in title:
                    tags.append("무료오픈팹")
                collected.append({
                    "id": stable_id("kanc", f"{canonical_url(link)}|{record['norm']}"),
                    "source_type": "official", "stage_fit": "now_2nd", "category": "반도체/공정",
                    "title": f"[KANC] {title}", "source": "한국나노기술원(KANC)",
                    "tags": tags, "deadline": date_str if iso_date else "공지 확인",
                    "summary": f"[{b_name}] 수원 광교 클린룸·장비 교육 게시판에서 실시간 수집된 공지입니다.",
                    "url": link, "_sort_date": iso_date,
                })
                kept += 1
            part_logs.append(f"KANC {kept}건")
        except Exception as e:
            part_logs.append(f"KANC 오류({type(e).__name__})")

    print(f"🔬 {' | '.join(part_logs)}")
    return collected


def fetch_google_rss(session: requests.Session, query: str, category: str, default_tags: list, days: int, stats: dict, seen_records: list, seen_urls: set, limit: int = 5) -> list:
    encoded_q = urllib.parse.quote(f"{query} when:{days}d")
    url = f"https://news.google.com/rss/search?q={encoded_q}&hl=ko&gl=KR&ceid=KR:ko"
    collected, cutoff_date = [], datetime.now(KST) - timedelta(days=days)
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
            summary = desc if (desc and len(desc) > 25 and desc[:18] != title[:18]) else f"[{source}]에서 보도된 {category} 관련 최신 소식입니다. 원문에서 상세 일정을 확인하세요."
            collected.append({
                "id": stable_id("news", f"{record['url']}|{record['norm']}"),
                "source_type": "news", "title": title, "source": source, "category": category,
                "tags": list(default_tags) + ["뉴스기사"], "deadline": f"보도 {pub_date}",
                "summary": summary, "url": link, "_sort_date": pub_date,
            })
            if len(collected) >= limit:
                break
    except Exception as e:
        print(f"  [!] 뉴스 수집 오류 ({category}): {type(e).__name__}")
    return collected


def fetch_saramin_jobs(session: requests.Session, verbose: bool = False) -> tuple[list, str]:
    if not SARAMIN_ACCESS_KEY:
        print("💼 사람인 API: SARAMIN_ACCESS_KEY 미설정 — 자동 스킵")
        return [], "미설정"
    collected, seen_ids, seen_records, seen_urls = [], set(), [], set()
    calls_ok, filtered_out = 0, 0
    for q_info in SARAMIN_QUERIES:
        params = {"access-key": SARAMIN_ACCESS_KEY, "fields": "posting-date,expiration-date", **q_info["params"]}
        try:
            res = session.get(SARAMIN_API_URL, params=params, headers={"Accept": "application/json"}, timeout=12)
            data = res.json() if res.content else {}
            if not res.ok or ("code" in data and "jobs" not in data):
                err_msg = mask_secret(data.get("message") or f"HTTP {res.status_code}", SARAMIN_ACCESS_KEY)[:80]
                print(f"  [!] 사람인 API 오류 ({q_info['label']}): {err_msg}")
                if res.status_code in (401, 403) or data.get("code") in (100, 101, 102):
                    return [], f"승인대기/인증오류({err_msg})"
                continue
            calls_ok += 1
            raw_jobs = (data.get("jobs") or {}).get("job") or []
            if isinstance(raw_jobs, dict):
                raw_jobs = [raw_jobs]
            kept = 0
            for job in raw_jobs:
                if str(job.get("active", "1")) != "1":
                    continue
                job_id, link = str(job.get("id") or "").strip(), safe_http_url(job.get("url") or "")
                if not job_id or not link or job_id in seen_ids:
                    continue
                pos = job.get("position") or {}
                title = strip_control_chars((pos.get("title") or "").strip())
                if len(title) < 3:
                    continue
                company = strip_control_chars((((job.get("company") or {}).get("detail") or {}).get("name")) or "").strip() or "기업"
                exp_info, edu_info = pos.get("experience-level") or {}, pos.get("required-education-level") or {}
                if str(exp_info.get("code") or "0") == "2" or str(edu_info.get("code") or "0") in ("1", "2", "4", "5", "9") or any(b in f"{company} {title}" for b in HARD_SPAM_KEYWORDS):
                    filtered_out += 1
                    continue
                pub_iso = strip_control_chars(job.get("posting-date") or "")[:10]
                record = build_dedupe_record(f"{company} {title}", link, pub_iso)
                if is_duplicate_record(record, seen_records, seen_urls):
                    continue
                loc_raw = strip_control_chars(((pos.get("location") or {}).get("name")) or "").replace("&gt;", ">")
                loc_short = ", ".join(x.strip() for x in loc_raw.split(",")[:2] if x.strip())
                jtype = strip_control_chars(((pos.get("job-type") or {}).get("name")) or "")
                jmid = strip_control_chars(((pos.get("job-mid-code") or {}).get("name")) or "")
                close_info = job.get("close-type") or {}
                exp_dt = strip_control_chars(job.get("expiration-date") or "")
                deadline = f"마감 {exp_dt[:10]}" if (str(close_info.get("code") or "") == "1" and len(exp_dt) >= 10) else (strip_control_chars(close_info.get("name") or "") or "상시/수시")
                summary = " · ".join(p for p in (jmid, jtype, strip_control_chars(exp_info.get("name") or ""), strip_control_chars(edu_info.get("name") or ""), loc_short) if p)[:115] + f" | {SARAMIN_ATTRIBUTION}"
                cat = "반도체/공정" if any(k in f"{title} {jmid}" for k in ("반도체", "웨이퍼", "공정", "클린룸")) else q_info["category"]
                cand = {
                    "id": f"saramin-{job_id}", "source_type": "saramin", "title": title, "source": company,
                    "category": cat, "tags": list(q_info["default_tags"]), "deadline": deadline,
                    "summary": summary, "url": link, "_sort_date": pub_iso,
                }
                if score_item_locally(cand)[0] < 45:
                    filtered_out += 1
                    continue
                seen_ids.add(job_id)
                seen_records.append(record)
                if record["url"]:
                    seen_urls.add(record["url"])
                collected.append(cand)
                kept += 1
                if kept >= q_info.get("max_keep", 12):
                    break
        except Exception as e:
            print(f"  [!] 사람인 API 수집 예외 ({q_info['label']}): {type(e).__name__}")
    status_msg = f"호출 {calls_ok}/{len(SARAMIN_QUERIES)}회 → {len(collected)}건" + (f"(제외 {filtered_out})" if verbose else "")
    print(f"💼 사람인 API: {status_msg}")
    return collected[:90], status_msg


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
        stage_tag = "🎯2학년도전" if item.get("stage_fit") == "now_2nd" else ("🏫교내" if item.get("stage_fit") == "school_notice" else "🔭미래JD")
        chunk = f"• **[{item['match_score']}점 · {stage_tag}]** {title}\n  └ {reason}" + (f" | [보기]({url})" if url else "")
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
    p = argparse.ArgumentParser(description=f"Sejong Career OS Crawler v{VERSION}")
    p.add_argument("--no-gemini", action="store_true", help="로컬 채점만 사용")
    p.add_argument("--no-discord", action="store_true", help="Discord 웹훅 발송 생략")
    p.add_argument("--no-saramin", action="store_true", help="사람인 API 호출 생략")
    p.add_argument("--dry-run", action="store_true", help="JSON 저장/알림 없이 미리보기")
    p.add_argument("--verbose", action="store_true", help="세부 로그 출력")
    return p.parse_args()


def main():
    args = parse_args()
    print("=" * 68)
    print(f"🚀 Sejong Career OS 통합 수집 봇 (v{VERSION}: KANC/IDEC/교내/사람인 분리 + 단계 태깅)")
    print("=" * 68)
    session = build_http_session()
    school_items, school_info = fetch_sejong_boards(session, verbose=args.verbose)
    idec_items = fetch_idec_courses(session, verbose=args.verbose)
    kanc_items = fetch_kanc_courses(session, verbose=args.verbose)
    saramin_items, saramin_info = ([], "옵션 생략") if args.no_saramin else fetch_saramin_jobs(session, verbose=args.verbose)

    news_items, seen_news_records, seen_news_urls = [], [], set()
    stats = {"spam": 0, "no_career_kw": 0, "duplicate": 0, "old": 0}
    for q_info in SEARCH_QUERIES:
        news_items.extend(fetch_google_rss(session, q_info["query"], q_info["category"], q_info["default_tags"], q_info["days"], stats, seen_news_records, seen_news_urls, limit=q_info.get("limit", 5)))

    dynamic_items = school_items + idec_items + kanc_items + saramin_items + news_items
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

    for it in dynamic_items:
        it["stage_fit"] = classify_stage_fit(it)

    official_portals = [{**p, "stage_fit": classify_stage_fit(p)} for p in OFFICIAL_PORTALS]

    school_items.sort(key=lambda x: (x.get("match_score", 0), x.get("deadline", "")), reverse=True)
    idec_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    kanc_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    saramin_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    news_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    for item in idec_items + kanc_items + saramin_items + news_items:
        item.pop("_sort_date", None)

    now_str = datetime.now(KST).strftime("%Y-%m-%d %H:%M")

    # 1) 공개 피드 (Git 추적 / GitHub Pages 안전 — 사람인 API 데이터 원천 제외)
    public_items = official_portals + kanc_items + idec_items + school_items + news_items
    pub_high = sum(1 for x in public_items if (x.get("match_score", 85) >= 70))
    pub_explore = len(public_items) - pub_high
    now2_cnt = sum(1 for x in public_items if x.get("stage_fit") == "now_2nd")
    crit_cnt = sum(1 for x in school_items if "25핵심" in x.get("tags", []))

    public_output = {
        "updated_at": f"{now_str} ({scoring_mode} · 공개 {len(public_items)}건: 🎯2학년도전 {now2_cnt} · 🔥강력추천 {pub_high})",
        "scoring_mode": scoring_mode,
        "school_scan_info": school_info,
        "school_board_url": "https://dept.sejong.ac.kr/aixee/intro/premployment.do",
        "saramin_split": True,
        "saramin_local_file": "./saramin_local.json",
        "saramin_info": "로컬 분리(saramin_local.json)" if saramin_items else saramin_info,
        "saramin_count": 0,
        "saramin_attribution": SARAMIN_ATTRIBUTION,
        "saramin_attribution_url": SARAMIN_ATTRIBUTION_URL,
        "items": public_items,
    }

    # 2) 사람인 API 로컬 전용 피드 (.gitignore 차단)
    sar_high = sum(1 for x in saramin_items if (x.get("match_score", 85) >= 70))
    sar_explore = len(saramin_items) - sar_high
    saramin_output = {
        "updated_at": now_str,
        "scoring_mode": scoring_mode,
        "saramin_info": saramin_info,
        "saramin_count": len(saramin_items),
        "high_count": sar_high,
        "explore_count": sar_explore,
        "saramin_attribution": SARAMIN_ATTRIBUTION,
        "saramin_attribution_url": SARAMIN_ATTRIBUTION_URL,
        "items": saramin_items,
    }

    if not args.dry_run:
        atomic_write_json(OUTPUT_JSON, public_output)
        print(f"💾 공개 피드 저장 완료: {OUTPUT_JSON}")
        if not args.no_saramin:
            if SARAMIN_ACCESS_KEY or SARAMIN_OUTPUT_JSON.exists():
                atomic_write_json(SARAMIN_OUTPUT_JSON, saramin_output)
                print(f"🔒 사람인 로컬 피드 저장 완료(.gitignore 보호): {SARAMIN_OUTPUT_JSON} ({len(saramin_items)}건)")
    else:
        print("🧪 DRY-RUN 모드: 파일 저장 및 알림 생략")
        if args.verbose:
            print("  [샘플 상위 6건]")
            for it in (kanc_items + school_items + news_items)[:6]:
                print(f"   - ({it['match_score']}점 · {it['stage_fit']}) {it['title'][:48]} | {it['match_reason']}")

    print("-" * 68)
    print(f"🧠 채점: {scoring_mode} | 뉴스차단: 스팸 {stats['spam']} · 무관 {stats['no_career_kw']} · 중복 {stats['duplicate']} · 만료 {stats['old']}")
    print(f"✅ 공개 {len(public_items)}건 = 공식 {len(official_portals)} + KANC {len(kanc_items)} + IDEC {len(idec_items)} | 교내 {len(school_items)}(25핵심 {crit_cnt}) | 뉴스 {len(news_items)} (🎯2학년도전: {now2_cnt}, 🔥70+: {pub_high})")
    print(f"🔒 로컬 사람인 {len(saramin_items)}건 (🔥70+: {sar_high}, 🗂️<70: {sar_explore})")
    print("=" * 68)
    if not args.no_discord:
        send_discord_alert([x for x in dynamic_items if x.get("match_tier") == "high"], dry_run=args.dry_run)


if __name__ == "__main__":
    main()