from __future__ import annotations

import requests

from config import (
    HARD_SPAM_KEYWORDS,
    SARAMIN_ACCESS_KEY,
    SARAMIN_API_URL,
    SARAMIN_ATTRIBUTION,
    SARAMIN_QUERIES,
)
from dedupe import build_dedupe_record, is_duplicate_record, safe_http_url
from scoring import score_item_locally, strip_control_chars
from sources.base import HTTP_TIMEOUT, BaseSource, SourceResult, mask_secret, polite_sleep


class SaraminSource(BaseSource):
    """사람인 Open API 수집기 — 로컬 전용(web/saramin_local.json), 키·URL 로그 노출 금지."""

    source_id = "saramin"
    source_name = "사람인 Open API(로컬)"
    source_group = "saramin"

    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        if not SARAMIN_ACCESS_KEY:
            return SourceResult(
                source_id=self.source_id,
                source_name=self.source_name,
                source_group=self.source_group,
                ok=True,
                items=[],
                note="미설정(스킵)",
            )

        collected: list[dict] = []
        seen_ids: set[str] = set()
        seen_records: list = []
        seen_urls: set = set()
        calls_ok, filtered_out = 0, 0

        for idx, q_info in enumerate(SARAMIN_QUERIES):
            if idx > 0:
                polite_sleep(0.12)
            params = {
                "access-key": SARAMIN_ACCESS_KEY,
                "fields": "posting-date,expiration-date",
                **q_info["params"],
            }
            try:
                res = session.get(
                    SARAMIN_API_URL,
                    params=params,
                    headers={"Accept": "application/json"},
                    timeout=HTTP_TIMEOUT,
                )
                data = res.json() if res.content else {}
                if not res.ok or ("code" in data and "jobs" not in data):
                    err_msg = mask_secret(
                        data.get("message") or f"HTTP {res.status_code}",
                        SARAMIN_ACCESS_KEY,
                    )[:80]
                    if verbose:
                        print(f"  [!] 사람인 API 오류 ({q_info['label']}): {err_msg}")
                    if res.status_code in (401, 403) or data.get("code") in (100, 101, 102):
                        return SourceResult(
                            source_id=self.source_id,
                            source_name=self.source_name,
                            source_group=self.source_group,
                            ok=False,
                            items=[],
                            note=f"승인대기/인증오류({err_msg})",
                            error=err_msg,
                        )
                    continue
                calls_ok += 1
                raw_jobs = (data.get("jobs") or {}).get("job") or []
                if isinstance(raw_jobs, dict):
                    raw_jobs = [raw_jobs]
                kept = 0
                for job in raw_jobs:
                    if str(job.get("active", "1")) != "1":
                        continue
                    job_id = str(job.get("id") or "").strip()
                    link = safe_http_url(job.get("url") or "")
                    if not job_id or not link or job_id in seen_ids:
                        continue
                    pos = job.get("position") or {}
                    title = strip_control_chars((pos.get("title") or "").strip())
                    if len(title) < 3:
                        continue
                    company = (
                        strip_control_chars((((job.get("company") or {}).get("detail") or {}).get("name")) or "").strip()
                        or "기업"
                    )
                    exp_info = pos.get("experience-level") or {}
                    edu_info = pos.get("required-education-level") or {}
                    if (
                        str(exp_info.get("code") or "0") == "2"
                        or str(edu_info.get("code") or "0") in ("1", "2", "4", "5", "9")
                        or any(b in f"{company} {title}" for b in HARD_SPAM_KEYWORDS)
                    ):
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
                    deadline = (
                        f"마감 {exp_dt[:10]}"
                        if (str(close_info.get("code") or "") == "1" and len(exp_dt) >= 10)
                        else (strip_control_chars(close_info.get("name") or "") or "상시/수시")
                    )
                    summary = (
                        " · ".join(
                            p
                            for p in (
                                jmid,
                                jtype,
                                strip_control_chars(exp_info.get("name") or ""),
                                strip_control_chars(edu_info.get("name") or ""),
                                loc_short,
                            )
                            if p
                        )[:115]
                        + f" | {SARAMIN_ATTRIBUTION}"
                    )
                    cat = (
                        "반도체/공정"
                        if any(k in f"{title} {jmid}" for k in ("반도체", "웨이퍼", "공정", "클린룸"))
                        else q_info["category"]
                    )
                    cand = {
                        "id": f"saramin-{job_id}",
                        "source_type": "saramin",
                        "sourceGroup": "saramin",
                        "title": title,
                        "source": company,
                        "category": cat,
                        "tags": list(q_info["default_tags"]),
                        "deadline": deadline,
                        "summary": summary,
                        "url": link,
                        "_sort_date": pub_iso,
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
            except Exception as exc:
                # 키/요청 URL 노출 방지를 위해 예외 타입명만 출력
                if verbose:
                    print(f"  [!] 사람인 API 예외 ({q_info['label']}): {type(exc).__name__}")

        status_msg = f"호출 {calls_ok}/{len(SARAMIN_QUERIES)}회 → {len(collected)}건" + (
            f"(제외 {filtered_out})" if verbose else ""
        )
        return SourceResult(
            source_id=self.source_id,
            source_name=self.source_name,
            source_group=self.source_group,
            ok=calls_ok > 0,
            items=collected[:90],
            note=status_msg,
        )
