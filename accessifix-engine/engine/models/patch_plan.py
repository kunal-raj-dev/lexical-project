"""
Patch Plan Contract.
Defines the safe boundary and exact constraints before AI can modify source code.
"""
from typing import List, Optional, Literal
from pydantic import BaseModel, Field


class PatchTarget(BaseModel):
    """
    Identifies WHERE the change should happen in the source code.
    Based strictly on verified source intelligence, NOT runtime DOM.
    """
    file_path: str = Field(description="Relative path to the source file within the repository")
    component_name: Optional[str] = Field(default=None, description="Name of the React/Vue component if applicable")
    element_type: str = Field(description="Type of the JSX/HTML element (e.g., 'button', 'img')")
    start_line: int = Field(description="Starting line of the target element in the source file")
    end_line: Optional[int] = Field(default=None, description="Ending line of the target element, if known")


class RemediationIntent(BaseModel):
    """
    Describes WHAT kind of accessibility fix is required semantically.
    """
    rule_id: str = Field(description="The accessibility rule violated (e.g., 'image-alt')")
    root_cause: str = Field(description="Plaintext explanation of the source-level issue")
    instruction: str = Field(description="Instruction for the future AI generator (e.g., 'Add descriptive alt text based on context')")


class PatchConstraint(BaseModel):
    """
    Describes constraints and boundaries for the AI Patch Generator.
    Prevents unbounded file modifications and arbitrary refactoring.
    """
    allowed_files: List[str] = Field(description="Strict list of files the patch is permitted to modify")
    forbid_dependency_changes: bool = Field(default=True, description="Do not allow changes to package.json")
    forbid_css_changes: bool = Field(default=True, description="Do not allow changes to CSS files unless explicitly allowed")
    forbid_api_changes: bool = Field(default=True, description="Do not change component props or public APIs")
    max_lines_changed: int = Field(default=50, description="Hard limit on the number of source lines the AI can modify")


class PatchPlan(BaseModel):
    """
    A precise, constrained description of the source-code change 
    that AccessiFix wants a future Patch Generator to attempt.
    """
    plan_id: str
    repository_identity: str = Field(description="URL or unique identifier of the source repository")
    commit_sha: str = Field(description="Verified commit SHA that this plan applies to")
    
    target: PatchTarget
    intent: RemediationIntent
    constraints: PatchConstraint


class PatchGenerationRequest(BaseModel):
    """
    Input contract for the future AI Patch Generator.
    Combines the deterministic plan with necessary context.
    """
    plan: PatchPlan
    source_context: str = Field(description="Actual source code snippet around the target for the LLM to inspect")


class PatchCandidate(BaseModel):
    """
    Output contract from the future AI Patch Generator.
    Represents proposed source code changes to be deterministicly validated.
    """
    patch_id: str
    plan_id: str
    base_commit_sha: str = Field(description="The commit SHA this patch was generated against")
    
    status: Literal["GENERATED", "REJECTED", "INVALID"] = Field(
        description="GENERATED means the LLM succeeded. It does NOT mean validated or safe."
    )
    
    files_changed: List[str] = Field(description="Files modified by this candidate")
    unified_diff: str = Field(description="The actual unified diff of the proposed changes")
    rationale: str = Field(description="The AI's explanation for the changes made")
