from __future__ import annotations

import datetime
import re
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from config import HTTP_CONNECT_TIMEOUT, HTTP_READ_TIMEOUT, POLITE_DELAY_SEC, VERSION
from scoring import strip_control_chars

HTTP_TIMEOUT = (HTTP_CONNECT_TIMEOUT, HTTP_READ_TIMEOUT)


@dataclass
class SourceResult:
    source_id: str
    source_name: str
    source_group: str
    ok: bool = True
    items: list[dict] = field(default_factory=list)
    elapsed_sec: float = 0.0
    note: str = ""
    error: str = ""
    stale_preserved: int = 0
    stats: dict = field(default_factory=dict)


def build_http_session() -> requests.Session:
    """Thread-local HTTP session with retry backoff and clean User-Agent."""
    session = requests.Session()
    retry = Retry(
        total=2,
        backoff_factor=0.6,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET", "POST"),
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers.update(
        {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                f"AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 (SejongCareerBot/{VERSION})"
            )
        }
    )
    return session


def polite_sleep(sec: float = POLITE_DELAY_SEC) -> None:
    if sec > 0:
        time.sleep(sec)


def ensure_response_encoding(res: requests.Response) -> None:
    if "charset=" not in (res.headers.get("Content-Type") or "").lower():
        res.encoding = res.apparent_encoding or "utf-8"


def clean_html(raw_html: str, max_len: int = 140) -> str:
    if not raw_html:
        return ""
    text = BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)
    text = strip_control_chars(re.sub(r"\s+", " ", text).strip())
    return text[:max_len] + ("..." if len(text) > max_len else "")


def clean_board_title(raw: str) -> str:
    title = strip_control_chars(re.sub(r"\s+", " ", (raw or "").replace("\ufeff", "")).strip())
    title = re.sub(r"^(?:공지|필독|새글|NEW|Notice)\s+", "", title, flags=re.I).strip()
    return re.sub(r"\s*(?:새글|NEW|첨부파일)\s*$", "", title, flags=re.I).strip()


def extract_board_date(anchor) -> tuple[str, str]:
    for parent_tag, attrs in (
        ("tr", {}),
        ("li", {}),
        ("div", {"class": re.compile(r"b-title|row|item|list", re.I)}),
    ):
        node = anchor.find_parent(parent_tag, attrs=attrs)
        if node:
            txt = node.get_text(" ")
            m = re.search(r"(20\d{2})[-./](\d{2})[-./](\d{2})", txt)
            if m:
                iso = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                return f"게시 {iso}", iso
            m2 = re.search(r"(?<!\d)(\d{2})[-./](\d{2})[-./](\d{2})(?!\d)", txt)
            if m2 and 24 <= int(m2.group(1)) <= 35:
                iso = f"20{m2.group(1)}-{m2.group(2)}-{m2.group(3)}"
                return f"게시 {iso}", iso
    return "게시 확인", ""


def extract_deadline_date(text: str) -> datetime.date | None:
    """마감일 문자열에서 비교 가능한 date 객체 추출 (Stale-While-Revalidate 보존 판단용)."""
    s = str(text or "")
    # Full YYYY-MM-DD / YYYY.MM.DD
    matches = re.findall(r"(20\d{2})[-./](\d{1,2})[-./](\d{1,2})", s)
    if matches:
        y, m, d = matches[-1]
        try:
            return datetime.date(int(y), int(m), int(d))
        except ValueError:
            return None
    # Short YY.MM.DD / YY-MM-DD
    short_m = re.findall(r"(?<!\d)(\d{2})[-./](\d{2})[-./](\d{2})(?!\d)", s)
    if short_m:
        yy, m, d = short_m[-1]
        if 24 <= int(yy) <= 35:
            try:
                return datetime.date(2000 + int(yy), int(m), int(d))
            except ValueError:
                return None
    return None


def mask_secret(text: str, secret: str) -> str:
    clean = strip_control_chars(str(text or ""))
    if secret and secret in clean:
        clean = clean.replace(secret, "***")
    return clean


class BaseSource(ABC):
    source_id: str = ""
    source_name: str = ""
    source_group: str = ""

    @abstractmethod
    def collect(self, session: requests.Session, verbose: bool = False) -> SourceResult:
        raise NotImplementedError

    def run(self, verbose: bool = False, session: requests.Session | None = None) -> SourceResult:
        started = time.perf_counter()
        own_session = session is None
        sess = session or build_http_session()
        try:
            result = self.collect(sess, verbose=verbose)
            result.elapsed_sec = round(time.perf_counter() - started, 2)
            for item in result.items:
                item.setdefault("sourceGroup", self.source_group)
            return result
        except Exception as exc:
            return SourceResult(
                source_id=self.source_id,
                source_name=self.source_name,
                source_group=self.source_group,
                ok=False,
                items=[],
                elapsed_sec=round(time.perf_counter() - started, 2),
                error=f"{type(exc).__name__}",
                note=f"예외({type(exc).__name__})",
            )
        finally:
            if own_session:
                sess.close()
