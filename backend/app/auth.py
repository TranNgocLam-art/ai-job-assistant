import hashlib, hmac, os, secrets, time
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column
from .db import Base, Session, uid
from .security import limit, hits

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True)
    password: Mapped[str] = mapped_column(String(200))

class Login(Base):
    __tablename__ = "logins"
    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int]
    expires: Mapped[float]

router = APIRouter(prefix="/api/auth")
sha = lambda t: hashlib.sha256(t.encode()).hexdigest()
def scrypt(pw, salt): return hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1).hex()

class Cred(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=200)
    password: str = Field(min_length=8, max_length=100)

def start(res: Response, user_id: int):
    token = secrets.token_urlsafe(32)
    with Session.begin() as s:
        s.query(Login).filter(Login.expires < time.time()).delete()
        s.add(Login(token=sha(token), user_id=user_id, expires=time.time() + 7 * 86400))
    res.set_cookie("sid", token, httponly=True, samesite="strict", max_age=7 * 86400, secure=os.getenv("COOKIE_SECURE") == "1")
    return {"ok": True}

@router.post("/register")
def register(c: Cred, req: Request, res: Response):
    limit(f"reg:{req.client.host}", 5, 3600)
    salt = os.urandom(16)
    with Session.begin() as s:
        if s.query(User).filter_by(email=c.email.lower()).first(): raise HTTPException(409, "Email đã được đăng ký.")
        u = User(email=c.email.lower(), password=salt.hex() + ":" + scrypt(c.password, salt))
        s.add(u); s.flush(); user_id = u.id
    return start(res, user_id)

@router.post("/login")
def login(c: Cred, req: Request, res: Response):
    key = f"login:{req.client.host}:{c.email.lower()}"
    limit(key, 5, 900)
    with Session() as s: u = s.query(User).filter_by(email=c.email.lower()).first()
    if u:
        salt, digest = u.password.split(":")
        if hmac.compare_digest(digest, scrypt(c.password, bytes.fromhex(salt))): hits.pop(key, None); return start(res, u.id)
    raise HTTPException(401, "Sai email hoặc mật khẩu.")

@router.post("/logout")
def logout(req: Request, res: Response):
    with Session.begin() as s: s.query(Login).filter_by(token=sha(req.cookies.get("sid", ""))).delete()
    res.delete_cookie("sid")
    return {"ok": True}

class Change(BaseModel):
    old: str = Field(max_length=100)
    new: str = Field(min_length=8, max_length=100)

@router.post("/password")
def password(c: Change, res: Response):
    limit(f"pw:{uid.get()}", 5, 900)
    with Session.begin() as s:
        u = s.get(User, uid.get())
        if u.password == "!": raise HTTPException(400, "Tài khoản Google/Facebook không có mật khẩu.")
        salt, digest = u.password.split(":")
        if not hmac.compare_digest(digest, scrypt(c.old, bytes.fromhex(salt))): raise HTTPException(400, "Mật khẩu cũ không đúng.")
        new = os.urandom(16); u.password = new.hex() + ":" + scrypt(c.new, new)
        s.query(Login).filter_by(user_id=u.id).delete()
    res.delete_cookie("sid")
    return {"ok": True}

async def guard(req: Request, call_next):
    path = req.url.path
    if not path.startswith("/api/") or path in ("/api/auth/register", "/api/auth/login", "/api/auth/providers") or path.startswith("/api/auth/oauth/"):
        return await call_next(req)
    with Session() as s: l = s.get(Login, sha(req.cookies.get("sid", "")))
    if not l or l.expires < time.time(): return JSONResponse({"detail": "Hãy đăng nhập."}, 401)
    uid.set(l.user_id)
    return await call_next(req)
