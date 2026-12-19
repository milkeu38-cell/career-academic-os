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
    title_low = (item.get("title", "")).lower()
    source_type = item.get("source_type", "")
    signals = detect_rule_signals(item)
    score = 54 + signals["crit_pts"] + signals["hard_off_pts"] + signals["soft_off_pts"]
    hits = list(signals["crit_hits"])
    notes = list(signals["hard_off_hits"]) + list(signals["soft_off_hits"])

    strong_pos = [
        ("반도체 공정", 18, "반도체 공정 핵심"),
        ("공정실습", 20, "현장 공정실습"),
        ("나노종합기술원", 18, "나노 공정 실습"),
        ("한국나노기술원", 16, "나노 공정 실습"),
        ("나노", 12, "나노/반도체 실습"),
        ("idec", 16, "IDEC 전문교육"),
        ("ksia", 16, "반도체산업협회 교육"),
        ("청년 hy-five", 18, "SK하이닉스 교육"),
        ("asml", 22, "외국계 장비 1순위"),
        ("어플라이드", 20, "외국계 장비사"),
        ("램리서치", 20, "외국계 장비사"),
        ("도쿄일렉트론", 20, "외국계 장비사"),
        ("kla", 20, "외국계 검사장비사"),
        ("안리쓰", 20, "외국계 계측기 기업"),
        ("키사이트", 20, "외국계 계측기 기업"),
        ("로데슈바르즈", 18, "외국계 계측기 기업"),
        ("텍사스인스트루먼트", 18, "외국계 FAE 기업"),
        ("texas instruments", 18, "외국계 FAE 기업"),
        ("퀄컴", 15, "글로벌 반도체 기업"),
        ("세메스", 16, "반도체 장비사"),
        ("원익ips", 16, "반도체 장비사"),
        ("유진테크", 15, "반도체 장비사"),
        ("주성엔지니어링", 15, "반도체 장비사"),
        ("한미반도체", 15, "반도체 장비사"),
        ("db하이텍", 16, "국내 파운드리 대기업"),
        ("삼성전자", 15, "메이저 반도체 대기업"),
        ("하이닉스", 15, "메이저 반도체 대기업"),
        ("fse", 20, "현장 장비 FSE"),
        ("cs엔지니어", 20, "장비 CS 엔지니어"),
        ("cs 엔지니어", 20, "장비 CS 엔지니어"),
        ("field service", 20, "현장 Field Service"),
        ("fae", 18, "반도체·계측 FAE"),
        ("field application", 18, "FAE 직무"),
        ("공정기술", 18, "반도체/제조 공정기술"),
        ("설비기술", 16, "반도체/제조 설비기술"),
        ("양산기술", 16, "반도체 양산기술"),
        ("생산기술", 15, "제조 생산기술"),
        ("현장실습", 16, "실무 현장실습"),
        ("추천채용", 14, "교내 추천채용"),
        ("영커리언스", 12, "지자체·기업 직무인턴"),
        ("ipp", 16, "장기 현장실습"),
        ("창의설계", 16, "교내 설계 경진대회"),
        ("동문선배", 15, "동문 진로 특강"),
        ("수강신청", 14, "학과 수강 안내"),
        ("설계교과목", 18, "필수 설계순서 안내"),
        ("학부연구생", 18, "연구실 실무경험"),
        ("반도체 아카데미", 17, "반도체 직무 아카데미"),
        ("신뢰성", 14, "하드웨어 신뢰성"),
        ("emc", 14, "전자파/신뢰성 평가"),
        ("전자파", 14, "EMC 평가 직무"),
        ("계측", 13, "계측/평가 직무"),
        ("광학", 13, "광학/레이저 직무"),
        ("레이저", 13, "광학/레이저 직무"),
        ("패키징", 13, "반도체 패키징"),
        ("전장", 12, "자동차 전장"),
        ("클린룸", 15, "팹/클린룸 현장"),
        ("설비", 12, "설비·장비 관련"),
        ("품질관리", 12, "제조 품질관리"),
        ("품질보증", 12, "품질보증(QA)"),
        ("품질", 10, "품질·제조 직무"),
        ("기술영업", 13, "공학 기술영업"),
        ("하드웨어", 11, "HW 직무"),
        ("rf", 12, "RF/초고주파 직무"),
        ("현대모비스", 13, "전장 핵심 대기업"),
        ("lg에너지솔루션", 13, "배터리 핵심 대기업"),
        ("lg이노텍", 13, "광학/기판 핵심 대기업"),
        ("삼성전기", 13, "기판/MLCC 핵심 대기업"),
        ("삼성sdi", 13, "배터리 핵심 대기업"),
        ("sk온", 12, "배터리 핵심 대기업"),
        ("한화에어로스페이스", 14, "방산 대기업"),
        ("한화시스템", 14, "방산/전자 대기업"),
        ("lig넥스원", 14, "방산/HW 대기업"),
    ]
    mid_pos = [
        ("채용공고", 12, "기업 채용공고"),
        ("공개채용", 10, "신입 공채"),
        ("인턴", 10, "인턴십"),
        ("신입", 8, "신입 채용"),
        ("채용", 7, "채용 소식"),
        ("설명회", 10, "채용설명회"),
        ("오픈캠퍼스", 12, "캠퍼스 채용행사"),
        ("교육생", 10, "실무 교육생 모집"),
        ("수강생", 9, "교육 수강 모집"),
        ("원서접수", 10, "원서 접수"),
        ("박람회", 8, "채용 박람회"),
        ("대학생", 6, "대학생 대상"),
        ("모집", 6, "교육/참가 모집"),
        ("공모전", 5, "공모전"),
        ("장학생", 10, "산학 장학생"),
    ]
    explore_signals = [
        ("경기도", -12, "경기 지역 제한 가능성"),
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
        ("sw개발", -18, "순수 SW 개발 성격"),
        ("소프트웨어 개발", -18, "순수 SW 개발 성격"),
        ("c++", -18, "C/C++ 개발 성격"),
        ("verilog", -16, "HDL/디지털설계 코딩 비중"),
        ("systemverilog", -16, "검증 코딩 비중"),
        ("펌웨어", -16, "C/펌웨어 개발 비중"),
        ("임베디드", -16, "C/임베디드 SW 성격"),
        ("firmware", -16, "펌웨어 개발 성격"),
        ("embedded", -14, "임베디드 SW 성격"),
        ("코딩", -14, "코딩 비중 높음"),
        ("프로그래밍", -14, "SW 개발 성격"),
        ("sw융합트랙", -14, "SW 트랙 성격"),
        ("해커톤", -14, "개발 해커톤"),
        ("고전", -16, "일반 교양 행사"),
        ("글쓰기", -14, "일반 비교과"),
        ("튜터링", -10, "기초 학습 프로그램"),
        ("광진구", -10, "일반 지역 공모전"),
    ]
    saramin_non_target = [
        ("경리", -34, "경리/사무 비공학 직무"),
        ("회계", -30, "재무/회계 비공학 직무"),
        ("세무", -30, "재무/세무 직무"),
        ("총무", -28, "총무/관리 비공학 직무"),
        ("인사", -24, "인사/HR 비공학 직무"),
        ("비서", -34, "비서 비공학 직무"),
        ("법무", -28, "법무 직무"),
        ("운전", -34, "운전/배송 직무"),
        ("지입", -36, "운송 직무"),
        ("경비", -36, "시설경비 직무"),
        ("미화", -36, "미화/청소 직무"),
        ("단순노무", -32, "단순 생산직"),
        ("오퍼레이터", -22, "단순 장비 오퍼레이터"),
        ("생산직", -20, "현장 오퍼레이터 성격"),
        ("포장", -28, "단순 제조/포장"),
        ("2교대", -18, "교대 생산직 가능성"),
        ("3교대", -18, "교대 생산직 가능성"),
        ("마케팅", -26, "마케팅 비공학 직무"),
        ("디자인", -24, "디자인 직무"),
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

    if source_type == "news":
        action_kws = ("모집", "접수", "신청", "교육생", "수강생", "공채", "설명회", "오픈캠퍼스", "박람회", "공고", "인턴")
        commentary_kws = ("인력난", "인력 부족", "취업률", "구직난", "연봉 순위", "전망", "기고", "칼럼", "사설", "경쟁률", "실업률")
        if any(k in title_low for k in commentary_kws) and not any(k in title_low for k in action_kws):
            score -= 18
            if "일반 동향/전망 기사" not in notes:
                notes.append("일반 동향/전망 기사")
        elif any(k in title_low for k in ("모집", "접수", "교육생", "수강생", "오픈캠퍼스", "채용설명회")):
            score += 6

    if source_type == "official" and "idec" in text:
        score += 10
        if any(loc in text for loc in ("온라인", "서울", "한양대", "광운대", "성균관", "고려대", "연세대", "본센터")):
            score += 6

    if source_type == "saramin":
        for kw, pts, label in saramin_non_target:
            if kw in text:
                score += pts
                if label not in notes:
                    notes.append(label)
        if any(k in text for k in ("엔지니어", "기술", "공정", "설비", "장비", "품질", "신뢰성", "fse", "fae", "계측")):
            score += 6

    if source_type == "school" and not signals["hard_off_hits"]:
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


def _call_gemini_chunk(session: requests.Session, model: str, chunk: list, verbose: bool = False) -> dict | None:
    compact = [
        {"id": it["id"], "source_type": it["source_type"], "category": it["category"], "source": it["source"], "title": it["title"], "summary": it.get("summary", "")[:90]}
        for it in chunk
    ]
    prompt = f"""너는 전자공학(단일전공, 공학인증 ABEEK 필수, 학사 졸업, C언어/순수 SW 개발 비선호, 반도체 공정·장비CS/FSE·계측/신뢰성·생산품질·FAE 선호) 학생의 커리어 OS 채점기야.
아래 항목들의 적합도 점수(15~98)와 1줄 이유를 순수 JSON 배열로만 반환해.

[채점 규칙]
- 85~98점: 핵심 학사/ABEEK 공지(전자소자설계, 전자소자공정실험, 반도체공정실험, 기초광학실험, 기초전자물리, 폐강, 증원, 추가 개설, 확약서, 포기서, 연구실인턴십, 안전교육), 외국계 장비사(ASML/AMAT/램리서치/TEL/KLA/키사이트/안리쓰/TI), 나노/IDEC/KSIA 공정실습, 대기업 공정/설비/신뢰성/FSE/FAE 채용·인턴
- 70~84점: 전공 직무 설명회/세미나/현장실습/산학장학생/동문 특강/중견 반도체·장비·전장 엔지니어 신입 채용
- 40~69점: 일반 비교과, 단순 동향/전망 기사, C/RTL/펌웨어/SW 개발 비중 높음, 타 지역 제한, 현장 오퍼레이터 성격
- 15~39점: 명확한 타겟 외(AI 광고 공모전, 장애대학생 특수자격 전형, 마케팅/영상/웹툰 공모전, 경리·회계·총무·운전 등 비공학 직무)

목록:
{json.dumps(compact, ensure_ascii=False)}

출력 형식:
[{{"id": "항목id", "score": 82, "reason": "한 줄 핵심 추천/분류 이유"}}]"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        res = session.post(
            url,
            headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
            json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.15, "responseMimeType": "application/json"}},
            timeout=35,
        )
        if not res.ok:
            if verbose:
                print(f"  [!] Gemini {model} 응답 오류: HTTP {res.status_code}")
            return None
        raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        cleaned = re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$", "", raw_text.strip(), flags=re.I).strip()
        results = json.loads(cleaned)
        if not isinstance(results, list):
            return None
        return {r["id"]: r for r in results if isinstance(r, dict) and "id" in r}
    except Exception as e:
        if verbose:
            print(f"  [!] Gemini {model} 예외: {type(e).__name__}")
        return None


def score_batch_with_gemini(session: requests.Session, items: list, verbose: bool = False) -> tuple[bool, str]:
    if not GEMINI_API_KEY or not items:
        return False, ""

    chunk_size = 45
    chunks = [items[i:i + chunk_size] for i in range(0, len(items), chunk_size)]

    for model in GEMINI_MODELS:
        score_map, ok_chunks = {}, 0
        for idx, chunk in enumerate(chunks):
            part = _call_gemini_chunk(session, model, chunk, verbose=verbose)
            if part is None:
                if idx == 0:
                    break
                continue
            score_map.update(part)
            ok_chunks += 1

        if ok_chunks == 0:
            continue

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

    return False, ""