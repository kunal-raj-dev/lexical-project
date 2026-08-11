import logging
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from engine.api.clusters import router as clusters_router
from engine.api.fixes import router as fixes_router
from engine.api.simulations import router as simulations_router
from engine.api.history import router as history_router
from engine.api.exports import router as exports_router
from engine.api.websocket import router as websocket_router
from engine.api.ai import router as ai_router
from engine.api.remediations import router as remediations_router
from engine.api.github import router as github_router
from engine.api.queues import router as queues_router

# Setup basic logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("accessifix.api")

app = FastAPI(
    title="AccessiFix Accessibility Engine",
    version="1.0.0",
    description="Domain specialist accessibility engine providing tiered, verified remediations."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(clusters_router)
app.include_router(fixes_router)
app.include_router(simulations_router)
app.include_router(history_router)
app.include_router(exports_router)
app.include_router(websocket_router)
app.include_router(ai_router)
app.include_router(remediations_router)
app.include_router(github_router)
app.include_router(queues_router)
@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "engine": "AccessiFix Engine",
        "version": "1.0.0",
        "service": "active"
    }


# Mount static asset folders
root_workspace = Path(__file__).resolve().parents[3]

demo_site_dir = Path(__file__).resolve().parents[2] / "demo-site"
if demo_site_dir.is_dir():
    app.mount("/demo-site", StaticFiles(directory=demo_site_dir, html=True), name="demo_site")

v2_dir = root_workspace / "landing-page-v2"
if v2_dir.is_dir():
    app.mount("/v2", StaticFiles(directory=v2_dir, html=True), name="frontend_v2")

v1_dir = root_workspace / "landing-page-v1"
if v1_dir.is_dir():
    app.mount("/", StaticFiles(directory=v1_dir, html=True), name="frontend")

