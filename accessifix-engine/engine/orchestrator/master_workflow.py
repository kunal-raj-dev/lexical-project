import logging
import uuid
import asyncio
from typing import List, Optional, Dict, Any

from engine.models import Finding, Cluster
from engine.clustering.clusterer import ClusterEngine
from engine.repository.models import RepositoryCoordinate, SourceSnapshot
from engine.repository.acquirer import RepositoryAcquirer
from engine.source_intelligence.client import SourceIntelligenceClient
from engine.source_intelligence.models import SourceMappingRequest, RuntimeEvidence, SourceMappingResult
from engine.models.patch_plan import PatchPlan, PatchTarget, RemediationIntent, PatchConstraint
from engine.ai.patch_generator import PatchGenerator
from engine.ai.patch_validator import PatchValidator
from engine.models.patch_validation import PatchValidationResult
from engine.sandbox.executor import SandboxExecutor
from engine.models.sandbox_verification import SandboxVerificationResult, FindingIdentity
from engine.orchestrator.models import RemediationWorkflowResult
from engine.telemetry.models import RemediationStage, TelemetryEventType
from engine.telemetry.event_bus import EventBus, global_event_bus

logger = logging.getLogger("accessifix.workflow")


class MasterOrchestrator:
    """
    Coordinates the full lifecycle from an accessibility Finding to a verified fix.
    Emits milestone telemetry events via EventBus during execution.
    """
    def __init__(self, event_bus: Optional[EventBus] = None):
        self.clusterer = ClusterEngine()
        self.repo_acquirer = RepositoryAcquirer()
        self.source_intel = SourceIntelligenceClient()
        from engine.ai.llm_gateway import LLMGateway
        from engine.config import EngineConfig
        self.patch_generator = PatchGenerator(LLMGateway(EngineConfig()))
        self.patch_validator = PatchValidator()
        self.sandbox_executor = SandboxExecutor()
        self.event_bus = event_bus if event_bus is not None else global_event_bus

    async def run_remediation_workflow(
        self,
        finding: Finding,
        repo_url: str,
        commit_sha: str,
        workflow_id: Optional[str] = None,
        snapshot: Optional[SourceSnapshot] = None,
        cleanup_snapshot: bool = True,
    ) -> RemediationWorkflowResult:
        
        wid = workflow_id or str(uuid.uuid4())
        result = RemediationWorkflowResult(
            workflow_id=wid,
            target_rule=finding.rule_id,
            repository_identity=repo_url,
            commit_sha=commit_sha,
            final_status="FAILED"
        )
        result.finding = finding

        # Ensure Job exists in EventBus
        if self.event_bus and not self.event_bus.get_job(wid):
            self.event_bus.create_job(
                workflow_id=wid,
                repository_url=repo_url,
                target_commit_sha=commit_sha,
                target_rule_id=finding.rule_id,
            )

        def emit(
            event_type: TelemetryEventType,
            stage: RemediationStage,
            stage_index: int,
            message: str,
            metadata: Optional[Dict[str, Any]] = None,
            final_status: Optional[str] = None,
            error_code: Optional[str] = None,
        ):
            if self.event_bus:
                self.event_bus.publish_event(
                    workflow_id=wid,
                    event_type=event_type,
                    stage=stage,
                    stage_index=stage_index,
                    message=message,
                    metadata=metadata,
                    final_status=final_status,
                    error_code=error_code,
                )

        is_external_snapshot = snapshot is not None
        active_snapshot = snapshot
        try:
            logger.info(f"[{wid}] Starting remediation for {finding.rule_id}")
            emit(
                TelemetryEventType.WORKFLOW_STARTED,
                RemediationStage.INITIALIZING,
                0,
                f"Starting remediation workflow for rule '{finding.rule_id}'.",
                {"rule_id": finding.rule_id, "repository": repo_url}
            )

            # ----------------------------------------------------
            # Stage 1: Acquire verified repository snapshot
            # ----------------------------------------------------
            if not active_snapshot:
                emit(
                    TelemetryEventType.STAGE_STARTED,
                    RemediationStage.REPOSITORY_ACQUISITION,
                    1,
                    f"Acquiring repository snapshot for commit {commit_sha[:7]}...",
                    {"commit_sha": commit_sha, "repository": repo_url}
                )
                try:
                    coord = RepositoryCoordinate(repository_url=repo_url, requested_commit_sha=commit_sha)
                    active_snapshot = self.repo_acquirer.acquire(coord)
                except Exception as e:
                    err_msg = f"Failed to acquire repository: {e}"
                    result.failure_stage = "REPOSITORY_ACQUISITION"
                    result.error_message = err_msg
                    emit(
                        TelemetryEventType.STAGE_FAILED,
                        RemediationStage.REPOSITORY_ACQUISITION,
                        1,
                        err_msg,
                        error_code="REPOSITORY_ACQUISITION_FAILED"
                    )
                    emit(
                        TelemetryEventType.WORKFLOW_FAILED,
                        RemediationStage.FAILED,
                        1,
                        err_msg,
                        error_code="REPOSITORY_ACQUISITION_FAILED"
                    )
                    return result
            else:
                emit(
                    TelemetryEventType.STAGE_STARTED,
                    RemediationStage.REPOSITORY_ACQUISITION,
                    1,
                    f"Reusing managed working snapshot at commit {commit_sha[:7]}...",
                    {"commit_sha": commit_sha, "repository": repo_url}
                )

            snapshot = active_snapshot

            if not snapshot.commit_sha.startswith(commit_sha) and not commit_sha.startswith(snapshot.commit_sha):
                err_msg = f"Requested {commit_sha} but acquired {snapshot.commit_sha}"
                result.failure_stage = "REPOSITORY_IDENTITY_MISMATCH"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.REPOSITORY_ACQUISITION,
                    1,
                    err_msg,
                    error_code="REPOSITORY_IDENTITY_MISMATCH"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    1,
                    err_msg,
                    error_code="REPOSITORY_IDENTITY_MISMATCH"
                )
                return result

            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.REPOSITORY_ACQUISITION,
                1,
                f"Repository snapshot verified at base commit {commit_sha[:7]}."
            )

            # ----------------------------------------------------
            # Stage 2: Root-cause clustering
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.ROOT_CAUSE_CLUSTERING,
                2,
                "Clustering runtime accessibility findings...",
                {"rule_id": finding.rule_id}
            )
            clusters = self.clusterer.cluster([finding])
            if not clusters:
                err_msg = "Could not form a cluster from the finding."
                result.failure_stage = "CLUSTERING"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.ROOT_CAUSE_CLUSTERING,
                    2,
                    err_msg,
                    error_code="CLUSTERING_FAILED"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    2,
                    err_msg,
                    error_code="CLUSTERING_FAILED"
                )
                return result

            cluster = clusters[0]
            result.cluster_id = cluster.cluster_id
            result.cluster = cluster
            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.ROOT_CAUSE_CLUSTERING,
                2,
                f"Formed root-cause cluster '{cluster.cluster_id}'.",
                {"cluster_id": cluster.cluster_id, "selectors": cluster.affected_selectors}
            )

            # ----------------------------------------------------
            # Stage 3: Source Intelligence (TSX AST mapping)
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.SOURCE_INTELLIGENCE,
                3,
                "Analyzing component TypeScript AST to locate target source...",
                {"rule_id": cluster.rule_id}
            )
            target_selector = cluster.affected_selectors[0] if cluster.affected_selectors else "body"
            mapping_req = SourceMappingRequest(
                repositoryPath=snapshot.local_path,
                commitSha=snapshot.commit_sha,
                runtimeEvidence=RuntimeEvidence(
                    ruleId=cluster.rule_id,
                    targetSelector=target_selector,
                    htmlSnippet=cluster.representative_snippet
                )
            )

            try:
                mapping_res = await self.source_intel.map_source(mapping_req)
                result.source_mapping_status = mapping_res.status
                result.source_mapping_result = mapping_res
            except Exception as e:
                err_msg = f"Source intelligence failed: {e}"
                result.failure_stage = "SOURCE_MAPPING"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.SOURCE_INTELLIGENCE,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_ERROR"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_ERROR"
                )
                return result

            if mapping_res.status == "AMBIGUOUS":
                err_msg = "Source Intelligence returned AMBIGUOUS matches."
                result.failure_stage = "SOURCE_MAPPING_AMBIGUOUS"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.SOURCE_INTELLIGENCE,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_AMBIGUOUS"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_AMBIGUOUS"
                )
                return result
            elif mapping_res.status == "NOT_FOUND" or not mapping_res.candidates:
                err_msg = "Source Intelligence could not locate the source."
                result.failure_stage = "SOURCE_MAPPING_NOT_FOUND"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.SOURCE_INTELLIGENCE,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_NOT_FOUND"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    3,
                    err_msg,
                    error_code="SOURCE_MAPPING_NOT_FOUND"
                )
                return result

            target_candidate = mapping_res.candidates[0]
            result.mapped_file = target_candidate.file
            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.SOURCE_INTELLIGENCE,
                3,
                f"Mapped target element to {target_candidate.file}:{target_candidate.sourceRange.start.line}",
                {"file": target_candidate.file, "line": target_candidate.sourceRange.start.line}
            )

            # ----------------------------------------------------
            # Stage 4: Build PatchPlan
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.PATCH_PLANNING,
                4,
                f"Constructing bounded patch constraints for {target_candidate.file}...",
                {"allowed_file": target_candidate.file}
            )
            plan = PatchPlan(
                plan_id=str(uuid.uuid4()),
                repository_identity=snapshot.repository_identity,
                commit_sha=snapshot.commit_sha,
                target=PatchTarget(
                    file_path=target_candidate.file,
                    component_name=target_candidate.component,
                    element_type=target_candidate.element,
                    start_line=target_candidate.sourceRange.start.line,
                    end_line=target_candidate.sourceRange.start.line + 20
                ),
                intent=RemediationIntent(
                    rule_id=cluster.rule_id,
                    description=finding.description,
                    violating_html=cluster.representative_snippet,
                    root_cause=cluster.likely_root_cause or "Accessibility rule violation",
                    instruction="Fix the accessibility issue in the target element."
                ),
                constraints=PatchConstraint(
                    allowed_files=[target_candidate.file],
                    forbid_dependency_changes=True,
                    forbid_css_changes=True,
                    forbid_api_changes=True,
                    max_lines_changed=50
                )
            )
            result.plan_id = plan.plan_id
            result.patch_plan = plan
            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.PATCH_PLANNING,
                4,
                "PatchPlan constraints established."
            )

            # ----------------------------------------------------
            # Stage 5: Generate PatchCandidate via AI
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.PATCH_GENERATION,
                5,
                f"Generating constrained patch candidate for {target_candidate.file}...",
                {"rule_id": cluster.rule_id}
            )
            try:
                patch_candidate = await self.patch_generator.generate_patch(plan)
                result.patch_id = patch_candidate.patch_id
                result.patch_candidate = patch_candidate
            except Exception as e:
                err_msg = f"Patch generation exception: {e}"
                result.failure_stage = "PATCH_GENERATION"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.PATCH_GENERATION,
                    5,
                    err_msg,
                    error_code="PATCH_GENERATION_ERROR"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    5,
                    err_msg,
                    error_code="PATCH_GENERATION_ERROR"
                )
                return result

            if patch_candidate.status in ["REJECTED", "INVALID"]:
                err_msg = f"Generator rejected patch: {patch_candidate.rationale}"
                result.failure_stage = "PATCH_GENERATION_FAILED"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.PATCH_GENERATION,
                    5,
                    err_msg,
                    error_code="PATCH_GENERATION_REJECTED"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    5,
                    err_msg,
                    error_code="PATCH_GENERATION_REJECTED"
                )
                return result

            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.PATCH_GENERATION,
                5,
                "AI patch candidate generated."
            )

            # ----------------------------------------------------
            # Stage 6: Deterministically validate candidate
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.PATCH_VALIDATION,
                6,
                "Performing independent deterministic AST syntax and safety checks...",
            )
            validation_result = self.patch_validator.validate(patch_candidate, plan, snapshot)
            result.patch_validation_status = validation_result.status
            result.validation_result = validation_result

            if validation_result.status != "VALID":
                failed_checks = [c.message for c in validation_result.checks if c.status == "FAIL"]
                err_msg = f"Validation failed: {', '.join(failed_checks)}"
                result.failure_stage = "PATCH_VALIDATION_FAILED"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.PATCH_VALIDATION,
                    6,
                    err_msg,
                    error_code="PATCH_VALIDATION_FAILED"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    6,
                    err_msg,
                    error_code="PATCH_VALIDATION_FAILED"
                )
                return result

            emit(
                TelemetryEventType.STAGE_COMPLETED,
                RemediationStage.PATCH_VALIDATION,
                6,
                "Deterministic AST validation checks passed."
            )

            # ----------------------------------------------------
            # Stage 7: Sandbox Execution & Runtime Re-scan
            # ----------------------------------------------------
            emit(
                TelemetryEventType.STAGE_STARTED,
                RemediationStage.SANDBOX_VERIFICATION,
                7,
                "Launching application in isolated sandbox and executing Playwright + Axe re-scan...",
                {"rule_id": finding.rule_id}
            )
            baseline_identity = FindingIdentity(
                rule_id=finding.rule_id,
                selectors=finding.selectors or [target_selector]
            )

            try:
                sandbox_result = await self.sandbox_executor.execute_and_verify(
                    candidate=patch_candidate,
                    validation_result=validation_result,
                    snapshot=snapshot,
                    baseline_finding=baseline_identity
                )
                result.sandbox_verification_status = sandbox_result.status
                result.sandbox_result = sandbox_result
            except Exception as e:
                err_msg = f"Sandbox threw exception: {e}"
                result.failure_stage = "SANDBOX_EXECUTION_ERROR"
                result.error_message = err_msg
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.SANDBOX_VERIFICATION,
                    7,
                    err_msg,
                    error_code="SANDBOX_EXECUTION_ERROR"
                )
                emit(
                    TelemetryEventType.WORKFLOW_FAILED,
                    RemediationStage.FAILED,
                    7,
                    err_msg,
                    error_code="SANDBOX_EXECUTION_ERROR"
                )
                return result

            if sandbox_result.status == "VERIFIED":
                result.final_status = "VERIFIED"
                result.error_message = sandbox_result.verification_reason
                emit(
                    TelemetryEventType.STAGE_COMPLETED,
                    RemediationStage.SANDBOX_VERIFICATION,
                    7,
                    f"Sandbox verification passed: {sandbox_result.verification_reason}"
                )
                emit(
                    TelemetryEventType.WORKFLOW_COMPLETED,
                    RemediationStage.COMPLETED,
                    7,
                    "Remediation workflow completed successfully with VERIFIED status.",
                    final_status="VERIFIED"
                )
                return result
            else:
                result.failure_stage = sandbox_result.status
                result.error_message = sandbox_result.verification_reason
                emit(
                    TelemetryEventType.STAGE_FAILED,
                    RemediationStage.SANDBOX_VERIFICATION,
                    7,
                    f"Sandbox verification halted: {sandbox_result.verification_reason}",
                    error_code=sandbox_result.status
                )
                emit(
                    TelemetryEventType.WORKFLOW_COMPLETED,
                    RemediationStage.COMPLETED,
                    7,
                    f"Remediation workflow completed with status NOT_VERIFIED: {sandbox_result.verification_reason}",
                    final_status="NOT_VERIFIED"
                )
                return result

        finally:
            if snapshot and cleanup_snapshot and not is_external_snapshot:
                try:
                    self.repo_acquirer._cleanup_workspace(snapshot.local_path)
                except Exception as e:
                    logger.warning(f"Error cleaning up snapshot {snapshot.local_path}: {e}")
            logger.info(f"[{wid}] Workflow complete: {result.final_status}")
