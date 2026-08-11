"""
FastAPI router for Multi-Format Report Exporters (JSON, HTML, CSV).
"""
import logging
from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import HTMLResponse, PlainTextResponse

from engine.storage.sqlite_store import store
from engine.exporters.json_exporter import export_json
from engine.exporters.html_exporter import export_html
from engine.exporters.csv_exporter import export_csv

logger = logging.getLogger("accessifix.api.exports")
router = APIRouter(prefix="/api", tags=["exports"])


def _get_bundle_or_404(scan_id: str):
    bundle = store.get_scan_bundle(scan_id)
    if not bundle or not bundle["meta"]:
        raise HTTPException(status_code=404, detail=f"Scan {scan_id} not found")
    return bundle


@router.get("/scans/{scan_id}/export/json")
async def download_json_report(scan_id: str):
    """
    Returns downloadable JSON audit report.
    """
    bundle = _get_bundle_or_404(scan_id)
    json_str = export_json(bundle["meta"], bundle["clusters"], bundle["fixes"])
    
    filename = f"accessifix-report-{scan_id}.json"
    return Response(
        content=json_str,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.get("/scans/{scan_id}/export/html", response_class=HTMLResponse)
async def download_html_report(scan_id: str, download: bool = False):
    """
    Returns standalone HTML executive audit report.
    If download=true parameter is passed, triggers attachment download.
    """
    bundle = _get_bundle_or_404(scan_id)
    html_str = export_html(bundle["meta"], bundle["clusters"], bundle["fixes"])
    
    headers = {}
    if download:
        filename = f"accessifix-report-{scan_id}.html"
        headers["Content-Disposition"] = f'attachment; filename="{filename}"'

    return HTMLResponse(content=html_str, headers=headers)


@router.get("/scans/{scan_id}/export/csv")
async def download_csv_report(scan_id: str):
    """
    Returns downloadable CSV audit report formatted for Jira / Linear / Excel.
    """
    bundle = _get_bundle_or_404(scan_id)
    csv_str = export_csv(bundle["meta"], bundle["clusters"], bundle["fixes"])
    
    filename = f"accessifix-report-{scan_id}.csv"
    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )
