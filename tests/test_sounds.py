"""Rest alert sound choice (per profile) and the bigger How to control."""
import re
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import service

GYM = {"barbell_enabled": "on", "barbell_bar": "45", "plate_45": "2", "station_rack": "on", "station_bench": "on"}
PERSONAL = {"goal": "hypertrophy", "n_exercises": "4", "units": "lb"}


@pytest.fixture
def app_db(tmp_path, monkeypatch):
    monkeypatch.setenv("FP_DB", str(tmp_path / "test.db"))
    from app.main import app
    return app, tmp_path


def phone(app):
    return TestClient(app)


def test_sound_is_chosen_per_profile_and_reaches_the_rest_bar(app_db):
    app, _ = app_db
    a, b = phone(app), phone(app)
    a.post("/profiles", data={"name": "Alex"})
    b.post("/profiles", data={"name": "Sam"})
    page = a.get("/settings").text
    assert 'name="rest_sound" value="triple" checked' in page          # default
    assert page.count('data-sound-preview="') == len(service.REST_SOUNDS) - 1   # every sound but "off"
    assert "sounds.js" in page

    a.post("/settings", data=dict(PERSONAL, rest_sound="bell"))
    assert 'name="rest_sound" value="bell" checked' in a.get("/settings").text
    assert 'name="rest_sound" value="triple" checked' in b.get("/settings").text   # Sam unchanged

    a.post("/gym", data=GYM)
    html = a.post("/workout/new").text
    assert 'data-sound="bell"' in html and "sounds.js" in html

    a.post("/settings", data=dict(PERSONAL, rest_sound="kazoo"))                 # unknown -> default
    assert 'name="rest_sound" value="triple" checked' in a.get("/settings").text


def test_every_sound_in_settings_exists_in_sounds_js():
    js = (Path(__file__).parents[1] / "app" / "static" / "sounds.js").read_text(encoding="utf-8")
    keys = set(re.findall(r"^    (\w+): (?:function|null)", js, re.M))
    assert keys == set(service.REST_SOUNDS)


def test_upgrade_to_v4_adds_the_sound_and_keeps_profiles(tmp_path, monkeypatch):
    path = tmp_path / "fitness.db"
    monkeypatch.setenv("FP_DB", str(path))
    from app import db
    conn = db.connect()
    conn.execute("INSERT INTO profiles(name, color, created_at) VALUES ('A', '#fff', 'now')")
    conn.commit()
    conn.close()
    old = sqlite3.connect(path)                           # make it a version-3 database again
    old.executescript("""
        CREATE TABLE p2 AS SELECT id, name, color, goal, n_exercises, units, created_at FROM profiles;
        DROP TABLE profiles; ALTER TABLE p2 RENAME TO profiles; PRAGMA user_version = 3;""")
    old.close()
    conn = db.connect()
    assert conn.execute("PRAGMA user_version").fetchone()[0] == db.SCHEMA_VERSION
    row = conn.execute("SELECT name, rest_sound FROM profiles").fetchone()
    assert tuple(row) == ("A", "triple")


def test_how_to_is_a_full_size_control(app_db):
    app, _ = app_db
    c = phone(app)
    c.post("/profiles", data={"name": "Alex"})
    c.post("/gym", data=GYM)
    html = c.post("/workout/new").text
    assert re.search(r'<summary><svg class="howto-icon".*?How to <span class="howto-sub">', html)
    css = (Path(__file__).parents[1] / "app" / "static" / "style.css").read_text(encoding="utf-8")
    assert "min-height: 52px" in css.split(".howto summary {")[1].split("}")[0]
