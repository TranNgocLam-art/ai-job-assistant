import os
from contextvars import ContextVar
from sqlalchemy import event
from sqlalchemy.orm import with_loader_criteria
from datetime import datetime
from sqlalchemy import create_engine, String, Text, Integer, DateTime, JSON
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///jobs_v2.db"), connect_args={"check_same_thread": False})
Session = sessionmaker(engine)

class Base(DeclarativeBase): pass

uid: ContextVar[int] = ContextVar("uid", default=0)

class Owned:
    user_id: Mapped[int] = mapped_column(Integer, default=lambda: uid.get(), index=True)

@event.listens_for(Session, "do_orm_execute")
def only_mine(st):
    if (st.is_select or st.is_delete or st.is_update) and not st.is_column_load:
        u = uid.get()
        st.statement = st.statement.options(with_loader_criteria(Owned, lambda cls: cls.user_id == u, include_aliases=True))

class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    cv_text: Mapped[str] = mapped_column(Text, default="")

class Application(Owned, Base):
    __tablename__ = "applications"
    id: Mapped[int] = mapped_column(primary_key=True)
    company: Mapped[str] = mapped_column(String(200))
    position: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(30), default="Đã lưu")
    note: Mapped[str] = mapped_column(Text, default="")
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    applied_date: Mapped[str] = mapped_column(String(30), default="")
    interview_at: Mapped[str] = mapped_column(String(30), default="")
    link: Mapped[str] = mapped_column(String(500), default="")
    contact_email: Mapped[str] = mapped_column(String(200), default="")
    cv_sent: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
