"""Unit tests for lib.dates — no server or database needed."""

import re
from datetime import datetime
from zoneinfo import ZoneInfo

from lib.dates import today_iso


def test_today_iso_format():
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", today_iso())


def test_today_iso_matches_named_zone():
    for zone in ("UTC", "Asia/Kolkata", "Pacific/Kiritimati", "Pacific/Pago_Pago"):
        before = datetime.now(ZoneInfo(zone)).strftime("%Y-%m-%d")
        result = today_iso(zone)
        after = datetime.now(ZoneInfo(zone)).strftime("%Y-%m-%d")
        assert result in {before, after}


def test_app_tz_env_is_the_default(monkeypatch):
    monkeypatch.setenv("APP_TZ", "Pacific/Kiritimati")
    assert today_iso() == today_iso("Pacific/Kiritimati")


def test_falls_back_to_utc_without_env(monkeypatch):
    monkeypatch.delenv("APP_TZ", raising=False)
    assert today_iso() == today_iso("UTC")
