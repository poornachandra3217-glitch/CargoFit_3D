from pathlib import Path

from fastapi.staticfiles import StaticFiles

from .main import app

# Register the frontend after FastAPI's API routes.
dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
