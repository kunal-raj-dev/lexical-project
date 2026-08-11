"""
FastAPI router for clusters.
"""
import logging
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, Body

import uuid
from engine.models import Finding
from engine.orchestrator.orchestrator import EngineOrchestrator
from engine.storage.sqlite_store import store
from engine.scanner.comprehensive_scanner import ComprehensiveScanner
from engine.scanner.url_validator import URLValidator
from engine.config import EngineConfig
from engine.api.scan_manager import scan_manager
import asyncio
from pydantic import BaseModel

logger = logging.getLogger("accessifix.api.clusters")
router = APIRouter(prefix="/api", tags=["clusters"])
config = EngineConfig()
orchestrator = EngineOrchestrator(config)
scanner = ComprehensiveScanner()
validator = URLValidator(allow_localhost=config.allow_localhost)

class ScanUrlRequest(BaseModel):
    url: str


@router.post("/scans")
async def create_scan_job(req: ScanUrlRequest):
    """
    Creates an async scan job and returns status immediately.
    Frontend can poll GET /api/scans/{scan_id}/status for progress.
    """
    is_valid, reason = validator.validate(req.url)
    if not is_valid:
        raise HTTPException(status_code=400, detail=f"Invalid URL: {reason}")

    job = scan_manager.create_job(req.url)
    
    # Schedule scan task asynchronously in background
    asyncio.create_task(scan_manager.run_scan_job(job.scan_id))
    
    return job.model_dump()


@router.get("/scans/{scan_id}/status")
async def get_scan_job_status(scan_id: str):
    """
    Returns progress and status of an async scan job.
    """
    job = scan_manager.get_job_status(scan_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Scan job {scan_id} not found")
    return job.model_dump()


@router.post("/scan-url")
async def scan_url_live(req: ScanUrlRequest):
    """
    Live URL scanner endpoint: takes a URL, runs headless Axe-core, 
    and passes the findings to the orchestrator.
    """
    logger.info(f"Live scan requested for URL: {req.url}")
    
    is_valid, reason = validator.validate(req.url)
    if not is_valid:
        logger.warning(f"URL validation failed for {req.url}: {reason}")
        raise HTTPException(status_code=400, detail=f"Invalid URL: {reason}")
    
    try:
        findings, screenshot_ref = await scanner.scan_url_comprehensive(req.url)
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    
    # Generate a unique scan ID for this session
    scan_id = f"live_scan_{uuid.uuid4().hex[:8]}"

    if not findings:
        scores = {"accessibility": 100, "seo": 100, "performance": 100, "overall": 100}
        store.save_scan(scan_id, 0, 0, {}, url=req.url, scores=scores, screenshot_ref=screenshot_ref)
        logger.info(f"0 issues found for {req.url}")
        return {
            "scanId": scan_id,
            "url": req.url,
            "status": "processed",
            "scores": scores,
            "totalFindings": 0,
            "deduplicatedFindings": 0,
            "clustersCount": 0,
            "clusters": [],
            "fixes": []
        }

    engine_res = await orchestrator.process_scan(findings)
    
    clusters, fixes = store.save_scan_result(scan_id, engine_res, url=req.url, screenshot_ref=screenshot_ref)
        
    return {
        "scanId": scan_id,
        "url": req.url,
        "status": "processed",
        "scores": engine_res.scores,
        "totalFindings": engine_res.total_findings,
        "deduplicatedFindings": engine_res.deduplicated_findings,
        "clustersCount": len(clusters),
        "clusters": [c.model_dump() for c in clusters],
        "fixes": [f.model_dump() for f in fixes],
    }


@router.post("/scans/{scan_id}/process")
async def process_scan(scan_id: str, findings: List[Finding] = Body(...)):
    """
    Receives raw/normalized findings from the scanner, runs the dedup + clustering
    engine, and persists the resulting clusters to the database.
    """
    logger.info(f"Processing scan {scan_id} with {len(findings)} findings")
    
    if not findings:
        raise HTTPException(status_code=400, detail="Findings list cannot be empty")
        
    engine_res = await orchestrator.process_scan(findings)
    
    clusters, _ = store.save_scan_result(scan_id, engine_res, url="submitted findings")
        
    return {
        "scanId": scan_id,
        "status": "processed",
        "totalFindings": engine_res.total_findings,
        "deduplicatedFindings": engine_res.deduplicated_findings,
        "clustersCount": len(clusters)
    }


@router.get("/scans/{scan_id}/clusters")
async def get_clusters(scan_id: str):
    """
    Returns clustered findings for a given scan ID from the database.
    """
    scan_meta = store.get_scan(scan_id)
    if scan_meta:
        clusters = store.get_clusters_for_scan(scan_id)
        fixes = store.get_fixes_for_scan(scan_id)
        return {
            "scanId": scan_id,
            "totalFindings": scan_meta["total_findings"],
            "deduplicatedFindings": scan_meta["deduplicated_findings"],
            "clusters": [c.model_dump() for c in clusters],
            "fixes": [f.model_dump() for f in fixes],
            "tokenUsage": scan_meta["token_usage"],
        }

    raise HTTPException(status_code=404, detail="No persisted scan found for this scan ID")


@router.get("/scans/{scan_id}/report")
async def get_scan_report(scan_id: str):
    """
    Returns detailed multi-matrix report breakdown for a scan.
    """
    scan_meta = store.get_scan(scan_id)
    if not scan_meta:
        raise HTTPException(status_code=404, detail="No persisted scan found for this scan ID")
    clusters = store.get_clusters_for_scan(scan_id)

    # Aggregate real matrix stats
    cat_counts = {}
    for c in clusters:
        cat = c.category
        if cat not in cat_counts:
            cat_counts[cat] = {"critical": 0, "serious": 0, "moderate": 0, "minor": 0, "total": 0}
        sev = c.severity.lower()
        if sev in cat_counts[cat]:
            cat_counts[cat][sev] += c.instance_count
        cat_counts[cat]["total"] += c.instance_count

    matrices = []
    for cat, stats in cat_counts.items():
        score = max(20, 100 - (stats["critical"] * 15 + stats["serious"] * 8 + stats["moderate"] * 4 + stats["minor"]))
        matrices.append({
            "category": cat,
            "title": f"{cat.capitalize()} Matrix",
            "score": score,
            "total_findings": stats["total"],
            "critical_count": stats["critical"],
            "serious_count": stats["serious"],
            "moderate_count": stats["moderate"],
            "minor_count": stats["minor"],
        })

    return {
        "scanId": scan_id,
        "overallScores": scan_meta["scores"],
        "matrices": matrices,
        "totalFindings": scan_meta["total_findings"] if scan_meta else len(clusters),
        "clustersCount": len(clusters),
    }
