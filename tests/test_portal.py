import importlib
import sys
from pathlib import Path

from fastapi.testclient import TestClient


def test_portal_chi_co_lien_ket():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "portal"))
    for m in [m for m in sys.modules if m == "app" or m.startswith("app.")]:
        del sys.modules[m]
    mod = importlib.import_module("app.main")
    c = TestClient(mod.app)
    d = c.get("/api/projects").json()
    assert [p["id"] for p in d["projects"]] == ["da1", "da2", "da3", "da4"]
    assert d["auth"]["url"].startswith("https://")
    assert c.get("/").status_code == 200
    assert c.post("/login", json={}).status_code in (404, 405)
