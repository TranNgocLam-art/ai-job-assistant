FROM node:22-slim AS web
WORKDIR /web
COPY frontend/ .
RUN npm ci && npm run build
FROM python:3.12-slim
WORKDIR /app
COPY backend/ backend/
RUN pip install --no-cache-dir -r backend/requirements.txt && useradd -m app && mkdir /data && chown app /data
COPY --from=web /web/dist frontend/dist
ENV DATABASE_URL=sqlite:////data/jobs.db COOKIE_SECURE=1
USER app
CMD ["sh","-c","uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
