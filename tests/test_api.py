import os, pathlib
pathlib.Path("test.db").unlink(missing_ok=True)
os.environ.update(DATABASE_URL="sqlite:///test.db", AI_API_KEY="", AI_MODEL="")
from fastapi.testclient import TestClient
from app import main
c = TestClient(main.app, headers={"x-app": "1"})
assert c.get("/api/profile").status_code == 401
assert c.post("/api/auth/register", json={"email": "a@x.vn", "password": "12345678"}).status_code == 200

def test_all():
    c.delete("/api/data")
    assert c.post("/api/analyze", json={"text": "x"*30}).status_code == 503
    assert c.post("/api/cv", files={"file": ("a.exe", b"x")}).status_code == 400
    assert c.post("/api/cv", files={"file": ("a.txt", "Python SQL".encode())}).status_code == 200
    assert c.get("/api/profile").json()["cv_text"] == "Python SQL"
    a = c.post("/api/applications", json={"company": "A", "position": "Intern"}).json()
    u = c.put(f"/api/applications/{a['id']}", json={"company": "A", "position": "Intern", "status": "Đã ứng tuyển"})
    assert u.json()["status"] == "Đã ứng tuyển"

def test_match(monkeypatch):
    monkeypatch.setattr(main, "ask_json", lambda *a: {"score": 70, "matched": [], "missing": [], "advice": "ok"})
    c.put("/api/profile", json={"cv_text": "Python"})
    assert c.post("/api/match", json={"text": "x"*30}).json()["score"] == 70
    monkeypatch.setattr(main, "ask_json", lambda *a: {"score": 500})
    assert c.post("/api/match", json={"text": "x"*30}).status_code == 503

def test_records_and_ai(monkeypatch):
    r = c.post("/api/records", json={"kind": "task", "title": "Học SQL"}).json()
    assert c.put(f"/api/records/{r['id']}", json={**r, "done": True}).json()["done"]
    from app import ai
    monkeypatch.setattr(ai, "ask", lambda *a: "xin chào")
    assert c.post("/api/ai", json={"mode": "chat", "input": "hi"}).json()["text"] == "xin chào"
    c.delete("/api/data")
    assert c.get("/api/records?kind=task").json() == []

def test_extract(monkeypatch):
    assert c.post("/api/extract", files={"file": ("a.txt", b"Intern Python")}).json()["text"] == "Intern Python"
    assert c.post("/api/extract", files={"file": ("a.exe", b"x")}).status_code == 400
    monkeypatch.setattr(main, "ask", lambda *a: "chu trong anh")
    assert c.post("/api/extract", files={"file": ("a.png", b"\x89PNG")}).json()["text"] == "chu trong anh"

def test_users_are_isolated():
    a = c.post("/api/applications", json={"company": "Rieng", "position": "Intern"}).json()
    c.put("/api/profile", json={"cv_text": "CV cua A"})
    other = TestClient(main.app, headers={"x-app": "1"})
    other.post("/api/auth/register", json={"email": "b@x.vn", "password": "12345678"})
    assert other.get("/api/applications").json() == []
    assert other.get("/api/profile").json()["cv_text"] == ""
    assert other.put(f"/api/applications/{a['id']}", json={"company": "x", "position": "y"}).status_code == 404
    other.delete(f"/api/applications/{a['id']}"); other.delete("/api/data")
    assert c.get("/api/applications").json()[0]["company"] == "Rieng"
    assert c.get("/api/profile").json()["cv_text"] == "CV cua A"
    c.post("/api/auth/logout")
    assert c.get("/api/applications").status_code == 401

def test_security():
    bare = TestClient(main.app)
    assert bare.post("/api/auth/login", json={}).status_code == 403
    assert bare.get("/api/profile", headers={"host": "evil.com"}).status_code == 400
    bad = {"email": "a@x.vn", "password": "saimatkhau"}
    codes = [c.post("/api/auth/login", json=bad).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]
    assert c.post("/api/auth/login", json={"email": "b@x.vn", "password": "12345678"}).status_code == 200
    assert c.post("/api/cv", files={"file": ("a.pdf", b"not a pdf")}).status_code == 400

def test_oauth(monkeypatch):
    from app import oauth
    u = TestClient(main.app, headers={"x-app": "1"})
    assert u.get("/api/auth/providers").json() == {"google": False, "facebook": False}
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "id"); monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "s")
    r = u.get("/api/auth/oauth/google/start", follow_redirects=False)
    state = r.cookies["oauth_state"].strip('"').split(".")[1]
    bad = u.get("/api/auth/oauth/google/callback?code=c&state=sai", follow_redirects=False)
    assert bad.headers["location"] == "/?loi=oauth"
    class R:
        def raise_for_status(self): pass
        def json(self): return {"access_token": "t", "sub": "42"}
    monkeypatch.setattr(oauth.httpx, "post", lambda *a, **k: R())
    monkeypatch.setattr(oauth.httpx, "get", lambda *a, **k: R())
    ok = u.get(f"/api/auth/oauth/google/callback?code=c&state={state}", follow_redirects=False)
    assert ok.headers["location"] == "/"
    assert u.get("/api/profile").status_code == 200
