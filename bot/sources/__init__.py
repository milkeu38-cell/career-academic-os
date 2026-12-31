from sources.base import BaseSource, SourceResult, build_http_session
from sources.dodream import DoDreamSource
from sources.google_rss import GoogleRssSource
from sources.idec import IdecSource
from sources.jobalio import JobAlioSource
from sources.kanc import KancSource
from sources.ksa import KsaSource
from sources.ksia import KsiaSource
from sources.ktl import KtlSource
from sources.saramin import SaraminSource
from sources.sejong import SejongSource
from sources.ust import UstSource
from sources.work24 import Work24Source


def get_public_sources() -> list[BaseSource]:
    return [
        SejongSource(),
        DoDreamSource(),
        KancSource(),
        KsiaSource(),
        IdecSource(),
        KtlSource(),
        KsaSource(),
        UstSource(),
        JobAlioSource(),
        Work24Source(),
        GoogleRssSource(),
    ]


__all__ = [
    "BaseSource",
    "SourceResult",
    "build_http_session",
    "get_public_sources",
    "SejongSource",
    "DoDreamSource",
    "KancSource",
    "KsiaSource",
    "IdecSource",
    "KtlSource",
    "KsaSource",
    "UstSource",
    "JobAlioSource",
    "Work24Source",
    "GoogleRssSource",
    "SaraminSource",
]
