import time
from fastapi import HTTPException

hits: dict[str, list[float]] = {}
def limit(key: str, n: int, seconds: int):
    now = time.time()
    recent = [t for t in hits.get(key, []) if now - t < seconds]
    if len(recent) >= n:
        raise HTTPException(429, "Thao tác quá nhiều lần. Hãy đợi một lúc rồi thử lại.")
    hits[key] = recent + [now]
