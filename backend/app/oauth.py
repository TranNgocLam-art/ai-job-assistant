import os, secrets, time, httpx
from urllib.parse import urlencode
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from .db import Session
from .auth import User, start

router = APIRouter(prefix="/api/auth")
P = {
 "google": ("https://accounts.google.com/o/oauth2/v2/auth", "https://oauth2.googleapis.com/token", "https://openidconnect.googleapis.com/v1/userinfo", "openid email", "sub"),
 "facebook": ("https://www.facebook.com/dialog/oauth", "https://graph.facebook.com/oauth/access_token", "https://graph.facebook.com/me?fields=id", "public_profile", "id"),
}
def conf(p):
    return os.getenv(f"{p.upper()}_CLIENT_ID", "").strip(), os.getenv(f"{p.upper()}_CLIENT_SECRET", "").strip()
def callback_url(p): return os.getenv("PUBLIC_URL", "http://localhost:8000").rstrip("/") + f"/api/auth/oauth/{p}/callback"

@router.get("/providers")
def providers(): return {p: all(conf(p)) for p in P}

@router.get("/oauth/{p}/start")
def begin(p: str):
    if p not in P or not all(conf(p)): raise HTTPException(404, "Chưa cấu hình.")
    state = secrets.token_urlsafe(24)
    res = RedirectResponse(P[p][0] + "?" + urlencode({"client_id": conf(p)[0], "redirect_uri": callback_url(p), "response_type": "code", "scope": P[p][3], "state": state}))
    res.set_cookie("oauth_state", f"{p}.{state}", httponly=True, samesite="lax", max_age=600, secure=os.getenv("COOKIE_SECURE") == "1")
    return res

@router.get("/oauth/{p}/callback")
def callback(p: str, req: Request, code: str = "", state: str = ""):
    fail = RedirectResponse("/?loi=oauth", 303)
    if p not in P or not code or not secrets.compare_digest(req.cookies.get("oauth_state", "").encode(), f"{p}.{state}".encode()): return fail
    cid, secret = conf(p)
    try:
        t = httpx.post(P[p][1], data={"client_id": cid, "client_secret": secret, "code": code, "redirect_uri": callback_url(p), "grant_type": "authorization_code"}, timeout=20)
        t.raise_for_status()
        me = httpx.get(P[p][2], headers={"Authorization": f"Bearer {t.json()['access_token']}"}, timeout=20)
        me.raise_for_status()
        key = f"{p}:{me.json()[P[p][4]]}"
    except (httpx.HTTPError, KeyError, ValueError): return fail
    # Không gộp theo email để tránh chiếm tài khoản.
    with Session.begin() as s:
        u = s.query(User).filter_by(email=key).first()
        if not u:
            u = User(email=key, password="!"); s.add(u); s.flush()
        user_id = u.id
    res = RedirectResponse("/", 303)
    start(res, user_id); res.delete_cookie("oauth_state")
    return res
