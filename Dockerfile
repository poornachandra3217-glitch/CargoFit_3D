FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 CARGOFIT_DB=/tmp/cargofit.sqlite3
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
COPY datasets ./datasets
COPY --from=frontend /build/dist ./frontend/dist
CMD ["sh", "-c", "exec uvicorn backend.production:app --host 0.0.0.0 --port ${PORT:-10000}"]
