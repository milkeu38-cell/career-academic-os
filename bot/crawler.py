from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path

import requests

# Ensure `bot/` directory is on sys.path whether invoked as `python bot/crawler.py` or imported from tests
BOT_ROOT = Path(__file__).resolve().parent
if str(BOT_ROOT) not in sys.path:
    sys.path.insert(0, str(BOT_ROOT))

from config import (
    ALERT_STATE_FILE,
    DISCORD_WEBHOOK_URL,
    GEMINI_API_KEY,
    KST,
    MAX_WORKERS,
    OFFICIAL_PORTALS,
    OUTPUT_JSON,
    SARAMIN_ACCESS_KEY,
    SARAMIN_ATTRIBUTION,
    SARAMIN_ATTRIBUTION_URL,
    SARAMIN_OUTPUT_JSON,
    VERSION,
)
from dedupe import safe_http_url
from scoring import (
    classify_eligibility_tag,
    classify_stage_fit,
    enrich_item_metadata,
    is_incumbent_only,
    score_batch_with_gemini,
    score_item_locally,
)
from sources import SaraminSource, SourceResult, build_http_session, get_public_sources
from sources.base import extract_deadline_date

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def atomic_write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp_path, path)


def load_previous_items(path: Path) -> list[dict]:
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data.get("items") if isinstance(data, dict) else None
        return [it for it in items if isinstance(it, dict)] if isinstance(items, list) else []
    except Exception:
        return []


def infer_item_source_group(item: dict) -> str:
    sg = str(item.get("sourceGroup") or "").strip()
    if sg:
        return sg
    item_id = str(item.get("id") or "")
    for prefix, grp in (
        ("off-", "official_portal"),
        ("aixee-", "sejong"),
        ("dodream-", "dodream"),
        ("kanc-", "kanc"),
        ("ksia-", "ksia"),
        ("idec-", "idec"),
        ("ktl-", "ktl"),
        ("ksa-", "ksa"),
        ("ust-", "ust"),
        ("alio-", "jobalio"),
        ("work24-", "work24"),
        ("news-", "news"),
        ("saramin-", "saramin"),
    ):
        if item_id.startswith(prefix):
            return grp
    return str(item.get("source_type") or "other")


def apply_stale_while_revalidate(
    results: list[SourceResult],
    previous_items: list[dict],
    today_date=None,
) -> list[SourceResult]:
    """실패한 소스에 대해 직전 activities.json 내 마감 전(deadline >= today) 유효 항목 자동 보존."""
    today = today_date or datetime.now(KST).date()
    prev_by_group: dict[str, list[dict]] = {}
    for it in previous_items:
        grp = infer_item_source_group(it)
        if grp == "official_portal":
            continue
        prev_by_group.setdefault(grp, []).append(it)

    for res in results:
        if res.ok:
            continue
        candidates = prev_by_group.get(res.source_group, [])
        preserved: list[dict] = []
        for old in candidates:
            dl = extract_deadline_date(str(old.get("deadline") or ""))
            # 명시적 마감일이 과거인 항목은 만료 제외, 오늘 이후이거나 상시/날짜미기재는 보존
            if dl is not None and dl < today:
                continue
            copy_item = dict(old)
            copy_item["sourceGroup"] = res.source_group
            tags = list(copy_item.get("tags") or [])
            if "SWR보존" not in tags:
                tags.append("SWR보존")
            copy_item["tags"] = tags
            preserved.append(copy_item)
        if preserved:
            res.items = preserved
            res.stale_preserved = len(preserved)
            res.note = f"SWR 보존 {len(preserved)}건 (원인: {res.error or res.note})"
    return results


def filter_incumbent_only(items: list[dict]) -> tuple[list[dict], int]:
    kept, dropped = [], 0
    for it in items:
        if is_incumbent_only(it):
            dropped += 1
            continue
        kept.append(it)
    return kept, dropped


def run_sources_parallel(
    sources: list,
    verbose: bool = False,
    max_workers: int = MAX_WORKERS,
) -> list[SourceResult]:
    """ThreadPoolExecutor로 소스별 병렬 수집 + 완전 장애 격리."""
    results_by_id: dict[str, SourceResult] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_map = {executor.submit(src.run, verbose): src for src in sources}
        for future in concurrent.futures.as_completed(future_map):
            src = future_map[future]
            try:
                results_by_id[src.source_id] = future.result()
            except Exception as exc:
                results_by_id[src.source_id] = SourceResult(
                    source_id=src.source_id,
                    source_name=src.source_name,
                    source_group=src.source_group,
                    ok=False,
                    items=[],
                    error=type(exc).__name__,
                    note=f"워커예외({type(exc).__name__})",
                )
    return [results_by_id[src.source_id] for src in sources]


def print_source_summary_table(results: list[SourceResult]) -> None:
    print("-" * 88)
    print(f"{'소스':<24} | {'상태':<14} | {'건수':>5} | {'시간':>6} | 비고")
    print("-" * 88)
    for r in results:
        status = (
            "OK"
            if r.ok
            else (f"STALE({r.stale_preserved})" if r.stale_preserved > 0 else "FAIL")
        )
        print(f"{r.source_name:<22} | {status:<14} | {len(r.items):>4}건 | {r.elapsed_sec:>5.2f}s | {r.note[:44]}")
    print("-" * 88)


def load_alerted_ids() -> list:
    if not ALERT_STATE_FILE.exists():
        return []
    try:
        data = json.loads(ALERT_STATE_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def save_alerted_ids(ids: list) -> None:
    try:
        ALERT_STATE_FILE.write_text(json.dumps(ids[-200:], ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def send_discord_alert(high_items: list, dry_run: bool = False) -> None:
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
        stage_tag = (
            "🎯2학년도전"
            if item.get("stage_fit") == "now_2nd"
            else ("🏫교내" if item.get("stage_fit") == "school_notice" else "🔭미래JD")
        )
        chunk = f"• **[{item['match_score']}점 · {stage_tag}]** {title}\n  └ {reason}" + (
            f" | [보기]({url})" if url else ""
        )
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
    t0 = time.perf_counter()
    args = parse_args()
    print("=" * 88)
    print(f"🚀 Sejong Career OS v{VERSION} 병렬 수집 파이프라인 (11대 공개 소스 + SWR 장애격리 + 3축 정밀채점)")
    print("=" * 88)

    previous_public_items = load_previous_items(OUTPUT_JSON)
    public_sources = get_public_sources()
    public_results = run_sources_parallel(public_sources, verbose=args.verbose, max_workers=MAX_WORKERS)
    apply_stale_while_revalidate(public_results, previous_public_items)

    if args.no_saramin:
        saramin_res = SourceResult(
            source_id="saramin",
            source_name="사람인 Open API(로컬)",
            source_group="saramin",
            ok=True,
            items=[],
            note="옵션 생략(--no-saramin)",
        )
    else:
        saramin_res = SaraminSource().run(verbose=args.verbose)

    all_results = public_results + [saramin_res]
    print_source_summary_table(all_results)

    # 소스별 아이템 수집 + 재직자 전용 자동 드롭
    incumbent_dropped_total = 0
    public_dynamic_items: list[dict] = []
    by_group: dict[str, list[dict]] = {}
    school_info = ""
    news_stats = {"spam": 0, "no_career_kw": 0, "duplicate": 0, "old": 0}

    for res in public_results:
        filtered, dropped = filter_incumbent_only(res.items)
        incumbent_dropped_total += dropped
        by_group[res.source_group] = filtered
        public_dynamic_items.extend(filtered)
        if res.source_id == "sejong":
            school_info = res.note
        elif res.source_id == "google_rss" and res.stats:
            news_stats = res.stats

    saramin_items, sar_dropped = filter_incumbent_only(saramin_res.items)
    incumbent_dropped_total += sar_dropped

    # 채점 (Gemini 배치 또는 로컬 정밀 3축 채점)
    dynamic_items = public_dynamic_items + saramin_items
    used_ai, used_model = (False, "")
    if not args.no_gemini and GEMINI_API_KEY and dynamic_items:
        with build_http_session() as score_session:
            used_ai, used_model = score_batch_with_gemini(score_session, dynamic_items, verbose=args.verbose)

    scoring_mode = f"Gemini AI ({used_model}) + 가드레일" if used_ai else f"로컬 스마트 채점 v{VERSION}"
    if not used_ai:
        for it in dynamic_items:
            s, reason, signals = score_item_locally(it)
            it["match_score"] = s
            it["match_tier"] = "high" if s >= 70 else "explore"
            it["match_reason"] = reason
            if signals["crit_hits"] and "25핵심" not in it.get("tags", []):
                it.setdefault("tags", []).append("25핵심")

    for it in dynamic_items:
        it["stage_fit"] = classify_stage_fit(it)
        enrich_item_metadata(it)

    official_portals = []
    for p in OFFICIAL_PORTALS:
        copy_p = dict(p)
        copy_p["stage_fit"] = classify_stage_fit(copy_p)
        copy_p["eligibilityTag"] = classify_eligibility_tag(copy_p)
        enrich_item_metadata(copy_p)
        official_portals.append(copy_p)

    # 그룹별 정렬 & 내부 정렬키 제거
    ordered_groups = ("kanc", "ksia", "idec", "ktl", "ksa", "dodream", "sejong", "ust", "jobalio", "work24", "news")
    sorted_public_dynamic: list[dict] = []
    for grp in ordered_groups:
        grp_items = by_group.get(grp, [])
        grp_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", ""), x.get("deadline", "")), reverse=True)
        for item in grp_items:
            item.pop("_sort_date", None)
        sorted_public_dynamic.extend(grp_items)

    saramin_items.sort(key=lambda x: (x.get("match_score", 0), x.get("_sort_date", "")), reverse=True)
    for item in saramin_items:
        item.pop("_sort_date", None)

    now_str = datetime.now(KST).strftime("%Y-%m-%d %H:%M")

    # 1) 공개 피드 (Git 추적 / GitHub Pages 안전 — 사람인 API 데이터 원천 제외)
    public_items = official_portals + sorted_public_dynamic
    pub_high = sum(1 for x in public_items if (x.get("match_score", 85) >= 70))
    now2_cnt = sum(1 for x in public_items if x.get("stage_fit") == "now_2nd")
    crit_cnt = sum(1 for x in by_group.get("sejong", []) if "25핵심" in x.get("tags", []))

    source_summary = {
        r.source_id: {
            "name": r.source_name,
            "ok": r.ok,
            "count": len(by_group.get(r.source_group, [])),
            "stale_preserved": r.stale_preserved,
            "elapsed_sec": r.elapsed_sec,
            "note": r.note,
        }
        for r in public_results
    }

    public_output = {
        "updated_at": f"{now_str} ({scoring_mode} · 공개 {len(public_items)}건: 🎯2학년도전 {now2_cnt} · 🔥강력추천 {pub_high})",
        "scoring_mode": scoring_mode,
        "school_scan_info": school_info,
        "school_board_url": "https://dept.sejong.ac.kr/aixee/intro/premployment.do",
        "saramin_split": True,
        "saramin_local_file": "./saramin_local.json",
        "saramin_info": "로컬 분리(saramin_local.json)" if saramin_items else saramin_res.note,
        "saramin_count": 0,
        "saramin_attribution": SARAMIN_ATTRIBUTION,
        "saramin_attribution_url": SARAMIN_ATTRIBUTION_URL,
        "source_summary": source_summary,
        "items": public_items,
    }

    # 2) 사람인 API 로컬 전용 피드 (.gitignore 차단)
    sar_high = sum(1 for x in saramin_items if (x.get("match_score", 85) >= 70))
    sar_explore = len(saramin_items) - sar_high
    saramin_output = {
        "updated_at": now_str,
        "scoring_mode": scoring_mode,
        "saramin_info": saramin_res.note,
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
            print("  [신규 동적 공고 상위 10건 샘플]")
            for it in sorted(sorted_public_dynamic, key=lambda x: x.get("match_score", 0), reverse=True)[:10]:
                print(
                    f"   - ({it['match_score']}점 · {it['eligibilityTag']} · {it.get('sourceGroup')}) "
                    f"{it['title'][:50]} | {it['match_reason'][:45]}"
                )

    total_sec = round(time.perf_counter() - t0, 2)
    print(
        f"🧠 채점: {scoring_mode} | 재직자드롭 {incumbent_dropped_total}건 | "
        f"뉴스차단: 스팸 {news_stats['spam']} · 무관 {news_stats['no_career_kw']} · 중복 {news_stats['duplicate']} · 만료 {news_stats['old']}"
    )
    print(
        f"✅ 공개 {len(public_items)}건 (공식 {len(official_portals)} + 동적 {len(sorted_public_dynamic)}, "
        f"25핵심 {crit_cnt}, 🎯2학년도전 {now2_cnt}, 🔥70+ {pub_high}) | 총 소요 {total_sec}s"
    )
    print(f"🔒 로컬 사람인 {len(saramin_items)}건 (🔥70+: {sar_high}, 🗂️<70: {sar_explore})")
    print("=" * 88)

    if not args.no_discord:
        send_discord_alert([x for x in dynamic_items if x.get("match_tier") == "high"], dry_run=args.dry_run)


if __name__ == "__main__":
    main()
