import logging
from typing import List, Dict, Optional, Any
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field

from engine.models import Finding
from engine.queue.models import (
    RemediationQueue,
    RemediationBatchReport,
    QueueStatus,
)
from engine.queue.remediation_queue import RemediationQueueEngine

from engine.github.publisher import store_authoritative_batch_report

logger = logging.getLogger("accessifix.api.queues")

router = APIRouter(prefix="/api/v1/queues", tags=["queues"])

_active_queues: Dict[str, RemediationQueue] = {}
_completed_batch_reports: Dict[str, RemediationBatchReport] = {}
_queue_engine = RemediationQueueEngine()


class CreateQueueRequest(BaseModel):
    repository_url: str
    base_commit_sha: str
    findings: List[Finding]
    async_mode: bool = False
    max_retries_per_finding: int = 1


class QueueResponse(BaseModel):
    queue_id: str
    status: str
    total_findings: int
    verified_count: int
    failed_count: int
    current_index: int
    batch_report: Optional[RemediationBatchReport] = None


async def _run_queue_background(queue: RemediationQueue, max_retries: int):
    try:
        report = await _queue_engine.run_queue(queue, max_retries_per_finding=max_retries)
        _completed_batch_reports[queue.queue_id] = report
        store_authoritative_batch_report(report)
    except Exception as e:
        logger.error(f"[{queue.queue_id}] Background queue execution failed: {e}", exc_info=True)


@router.post("", response_model=QueueResponse)
async def create_and_run_queue(request: CreateQueueRequest, background_tasks: BackgroundTasks):
    """
    Creates a new sequential remediation queue from raw accessibility findings.
    - Synchronous (default): executes all findings sequentially and returns final batch report.
    - Asynchronous (async_mode=True): starts queue in background and returns active queue status.
    """
    queue = _queue_engine.create_queue_from_findings(
        repository_url=request.repository_url,
        base_commit_sha=request.base_commit_sha,
        raw_findings=request.findings
    )
    _active_queues[queue.queue_id] = queue

    if request.async_mode:
        background_tasks.add_task(_run_queue_background, queue, request.max_retries_per_finding)
        return QueueResponse(
            queue_id=queue.queue_id,
            status=queue.status.value,
            total_findings=queue.total_findings,
            verified_count=queue.verified_count,
            failed_count=queue.failed_count,
            current_index=queue.current_index,
        )

    # Synchronous mode
    batch_report = await _queue_engine.run_queue(queue, max_retries_per_finding=request.max_retries_per_finding)
    _completed_batch_reports[queue.queue_id] = batch_report
    store_authoritative_batch_report(batch_report)

    return QueueResponse(
        queue_id=queue.queue_id,
        status=queue.status.value,
        total_findings=queue.total_findings,
        verified_count=queue.verified_count,
        failed_count=queue.failed_count,
        current_index=queue.current_index,
        batch_report=batch_report,
    )


@router.get("/{queue_id}", response_model=QueueResponse)
async def get_queue_status(queue_id: str):
    """Retrieves current queue progress and completed batch report."""
    queue = _active_queues.get(queue_id)
    if not queue:
        raise HTTPException(status_code=404, detail=f"Remediation queue '{queue_id}' not found.")

    batch_report = _completed_batch_reports.get(queue_id)
    return QueueResponse(
        queue_id=queue.queue_id,
        status=queue.status.value,
        total_findings=queue.total_findings,
        verified_count=queue.verified_count,
        failed_count=queue.failed_count,
        current_index=queue.current_index,
        batch_report=batch_report,
    )
