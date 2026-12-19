import json
import re
import requests

from config import (
    CRITICAL_25_SCHOOL_KEYWORDS,
    GEMINI_API_KEY,
    GEMINI_MODELS,
    HARD_OFF_TARGET_SIGNALS,
    SOFT_OFF_TARGET_REGEX_SIGNALS,
)


def strip_control_chars(text: str) -> str:
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text or "")


def detect_rule_signals(item: dict) -> dict:
    source_type = item.get("source_type", "")
    text = f"{item.get('title', '')} {item.get('summary', '')} {item.get('source', '')}".lower()
    title_low = (item.get("title", "")).lower()

    crit_hits, crit_pts = [], 0
    if source_type == "school":
        for kw, pts, label in CRITICAL_25_SCHOOL_KEYWORDS:
            if kw.lower() in title_low or kw.lower() in text:
                crit_pts += pts
                if label not in crit_hits:
                    crit_hits.append(label)

    hard_off_hits, hard_off_pts = [], 0
    soft_off_hits, soft_off_pts = [], 0

    for kw, pts, label in HARD_OFF_TARGET_SIGNALS:
        if kw.lower() in text:
            hard_off_pts += pts
            if label not in hard_off_hits:
                hard_off_hits.append(label)

    for pat, pts, label, is_hard in SOFT_OFF_TARGET_REGEX_SIGNALS:
        if re.search(pat, text, flags=re.I):
            if is_hard:
                hard_off_pts += pts
                if label not in hard_off_hits:
                    hard_off_hits.append(label)
            else:
                soft_off_pts += pts
                if label not in soft_off_hits:
                    soft_off_hits.append(label)

    return {
        "crit_hits": crit_hits,
        "crit_pts": min(38, crit_pts),
        "hard_off_hits": hard_off_hits,
        "hard_off_pts": max(-55, hard_off_pts),
        "soft_off_hits": soft_off_hits,
        "soft_off_pts": soft_off_pts,
    }


def apply_score_guardrails(raw_score: int, item: dict, signals: dict) -> int:
    s = int(raw_score)
    if item.get("source_type") == "school" and signals["crit_hits"] and not signals["hard_off_hits"]:
        s = max(s, 85)
    if signals["hard_off_hits"]:
        s = min(s, 38)
    return max(15, min(98, s))


def score_item_locally(item: dict) -> tuple[int, str, dict]:
    text = f"{item.get('title', '')} {item.get('summary', '')} {item.get('source', '')}".lower()
    signals = detect_rule_signals(item)
    score = 54 + signals["crit_pts"] + signals["hard_off_pts"] + signals["soft_off_pts"]
    hits = list(signals["crit_hits"])
    notes = list(signals["hard_off_hits"]) + list(signals["soft_off_hits"])

    strong_pos = [
        ("반도체 공정", 18, "반도체 공정 핵심"),
        ("공정실습", 20, "현장 공정실습"),
        ("나노종합기술원", 18, "나노 공정 실습"),
        ("나노", 12, "나노/반도체 실습"),
        ("idec", 16, "IDEC 전문교육"),
        ("ksia", 16, "반도체산업협회 교육"),
        ("asml", 22, "외국계 장비 1순위"),
        ("어플라이드", 20, "외국계 장비사"),
        ("램리서치", 20, "외국계 장비사"),
        ("도쿄일렉트론", 20, "외국계 장비사"),
        ("안리쓰", 20, "외국계 계측기 기업"),
        ("키사이트", 20, "외국계 계측기 기업"),
        ("세메스", 16, "반도체 장비사"),
        ("db하이텍", 16, "국내 파운드리 대기업"),
        ("삼성전자", 15, "메이저 반도체 대기업"),
        ("하이닉스", 15, "메이저 반도체 대기업"),
        ("현장실습", 16, "실무 현장실습"),
        ("창의설계", 16, "교내 설계 경진대회"),
        ("동문선배", 15, "동문 진로 특강"),
        ("수강신청", 14, "학과 수강 안내"),
        ("설계교과목", 18, "필수 설계순서 안내"),
        ("학부연구생", 18, "연구실 실무경험"),
        ("반도체 아카데미", 17, "반도체 직무 아카데미"),
        ("설비", 12, "설비·장비 관련"),
        ("품질", 10, "품질·제조 직무"),
        ("신뢰성", 14, "하드웨어 신뢰성"),
        ("emc", 14, "전자파/신뢰성 평가"),
        ("현대모비스", 13, "전장 핵심 대기업"),
        ("lg에너지솔루션", 13, "배터리 핵심 대기업"),
        ("lg이노텍", 13, "광학/기판 핵심 대기업"),
        ("삼성전기", 13, "기판/MLCC 핵심 대기업"),
    ]
    mid_pos = [
        ("채용공고", 14, "기업 채용공고"),
        ("인턴", 10, "인턴십"),
        ("채용", 8, "채용 소식"),
        ("설명회", 10, "채용설명회"),
        ("대학생", 6, "대학생 대상"),
        ("모집", 5, "교육/참가 모집"),
        ("공모전", 5, "공모전"),
        ("장학생", 10, "산학 장학생"),
    ]
    explore_signals = [
        ("경기도", -14, "경기 지역 제한 가능성"),
        ("융기원", -14, "경기 지역 기관"),
        ("충북", -15, "타 지역(충북)"),
        ("경북", -15, "타 지역(경북)"),
        ("구미", -15, "타 지역(구미)"),
        ("부산", -15, "타 지역(부산)"),
        ("대구", -15, "타 지역(대구)"),
        ("광주", -14, "타 지역(광주)"),
        ("전남", -15, "타 지역(전남)"),
        ("전북", -15, "타 지역(전북)"),
        ("강원", -15, "타 지역(강원)"),
        ("제주", -15, "타 지역(제주)"),
        ("경남", -15, "타 지역(경남)"),
        ("충남", -14, "타 지역(충남)"),
        ("프론트엔드", -18, "순수 SW 개발 성격"),
        ("백엔드", -18, "순수 SW 개발 성격"),
        ("풀스택", -18, "순수 SW 개발 성격"),
        ("웹개발", -18, "순수 SW 개발 성격"),
        ("앱개발", -18, "순수 SW 개발 성격"),
        ("게임개발", -20, "게임 SW 성격"),
        ("코딩", -14, "코딩 비중 높음"),
        ("프로그래밍", -14, "SW 개발 성격"),
        ("sw융합트랙", -14, "SW 트랙 성격"),
        ("해커톤", -14, "개발 해커톤"),
        ("고전", -16, "일반 교양 행사"),
        ("글쓰기", -14, "일반 비교과"),
        ("튜터링", -10, "기초 학습 프로그램"),
        ("광진구", -10, "일반 지역 공모전"),
    ]

    for kw, pts, label in strong_pos:
        if kw in text:
            score += pts
            if label not in hits:
                hits.append(label)
    for kw, pts, label in mid_pos:
        if kw in text:
            score += pts
            if len(hits) < 3 and label not in hits:
                hits.append(label)
    for kw, pts, label in explore_signals:
        if kw in text:
            score += pts
            if label not in notes:
                notes.append(label)

    if item.get("source_type") == "school" and not signals["hard_off_hits"]:
        score += 10

    score = apply_score_guardrails(score, item, signals)

    if signals["hard_off_hits"]:
        reason = f"참고/탐색(타겟 외): {', '.join(signals['hard_off_hits'][:2])} — 현재 진로 조건과 불일치"
    elif signals["crit_hits"]:
        reason = f"강력 추천 [25핵심]: {', '.join(signals['crit_hits'][:3])} 즉시 확인 필요"
    elif score >= 70:
        reason = f"강력 추천: {', '.join(hits[:3]) or '전공/현장 직무'} 높은 연관성"
    elif notes:
        reason = f"참고/탐색: {', '.join(notes[:2])} — 직접 타겟은 아니나 필요 시 참고"
    else:
        reason = "참고/탐색: 일반 취업·교내 활동으로 관심 시 확인 권장"

    return score, reason, signals


def score_batch_with_gemini(session: requests.Session, items: list, verbose: bool = False) -> tuple[bool, str]:
    if not GEMINI_API_KEY or not items:
        return False, ""

    compact = [
        {
            "id": it["id"],
            "source_type": it["source_type"],
            "category": it["category"],
            "source": it["source"],
            "title": it["title"],
        }
        for it in items
    ]
    prompt = f"""너는 세종대 AI융합전자공학과 25학번 2학년(단일전공, 공학인증 ABEEK 필수, 학사 졸업, C언어/순수 SW 개발 비선호, 반도체 공정·장비CS/FSE·계측/신뢰성·생산품질 선호) 학생의 커리어 OS 채점기야.
아래 항목들의 적합도 점수(15~98)와 1줄 이유를 순수 JSON 배열로만 반환해.

[채점 규칙]
- 85~98점: 25학번 핵심 학사/ABEEK 공지(전자소자설계, 전자소자공정실험, 반도체공정실험, 기초광학실험, 기초전자물리, 폐강, 증원, 추가 개설, 확약서, 포기서, 연구실인턴십, 안전교육), 외국계 장비사(ASML/AMAT/램리서치/TEL), 나노/IDEC/KSIA 공정실습, 대기업 공정/설비/신뢰성 채용·인턴
- 70~84점: 전공 직무 설명회/세미나/현장실습/산학장학생/동문 특강
- 40~69점: 일반 비교과, 단순 MOU/대학홍보, SW/코딩 비중 높음, 타 지역 제한
- 15~39점: 명확한 타겟 외(AI 광고 공모전, 장애대학생 인턴십 등 특수자격 전형, 마케팅/영상/웹툰 공모전, 게임/비공학 분야)

목록:
{json.dumps(compact, ensure_ascii=False)}

출력 형식:
[{{"id": "항목id", "score": 82, "reason": "한 줄 핵심 추천/분류 이유"}}]"""

    for model in GEMINI_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            res = session.post(
                url,
                headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"temperature": 0.15, "responseMimeType": "application/json"},
                },
                timeout=30,
            )
            if not res.ok:
                if verbose:
                    print(f"  [!] Gemini {model} 응답 오류: HTTP {res.status_code}")
                continue

            raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            cleaned = re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", raw_text.strip(), flags=re.I).strip()
            results = json.loads(cleaned)
            if not isinstance(results, list):
                continue
            score_map = {r["id"]: r for r in results if isinstance(r, dict) and "id" in r}

            for it in items:
                local_score, local_reason, signals = score_item_locally(it)
                if it["id"] in score_map:
                    try:
                        ai_raw = int(score_map[it["id"]].get("score", local_score))
                    except (TypeError, ValueError):
                        ai_raw = local_score
                    final_score = apply_score_guardrails(ai_raw, it, signals)
                    ai_reason = strip_control_chars(str(score_map[it["id"]].get("reason", ""))).strip()[:95]
                    if signals["hard_off_hits"]:
                        final_reason = local_reason
                    elif signals["crit_hits"] and not ai_reason.startswith("강력 추천 [25핵심]"):
                        final_reason = f"강력 추천 [25핵심]: {ai_reason or local_reason}"[:95]
                    else:
                        final_reason = ai_reason or local_reason
                else:
                    final_score = local_score
                    final_reason = local_reason

                it["match_score"] = final_score
                it["match_tier"] = "high" if final_score >= 70 else "explore"
                it["match_reason"] = final_reason
                if signals["crit_hits"] and "25핵심" not in it["tags"]:
                    it["tags"].append("25핵심")

            return True, model
        except Exception as e:
            if verbose:
                print(f"  [!] Gemini {model} 예외: {type(e).__name__}")
            continue

    return False, ""