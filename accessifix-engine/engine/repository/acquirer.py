import os
import shutil
import tempfile
import subprocess
import logging
from typing import Optional
from urllib.parse import urlparse
from pathlib import Path

from .models import RepositoryCoordinate, SourceSnapshot
from .exceptions import (
    InvalidRepositoryURLError,
    UnsupportedRepositoryProviderError,
    WorkspaceFailureError,
    RepositoryAcquisitionFailedError,
    CommitNotFoundError,
    CheckoutFailedError,
    CommitIntegrityFailureError,
    RepositoryTimeoutError,
    RepositoryNotFoundError
)

logger = logging.getLogger("accessifix.repository.acquirer")


class RepositoryAcquirer:
    """Safely acquires a specific commit from a remote repository."""

    def __init__(self, workspace_root: Optional[str] = None, timeout: int = 60):
        # Allow override or fallback to system temp dir
        self.workspace_root = workspace_root or os.environ.get("ACCESSIFIX_REPOSITORY_ROOT")
        if not self.workspace_root:
            self.workspace_root = os.path.join(tempfile.gettempdir(), "accessifix_workspaces")
        
        self.timeout = timeout
        
        # Ensure workspace root exists
        os.makedirs(self.workspace_root, exist_ok=True)

    def _validate_url(self, url: str) -> bool:
        """Only allow public HTTPS/HTTP Git repositories."""
        try:
            parsed = urlparse(url)
            if parsed.scheme not in ("http", "https"):
                return False
            if not parsed.netloc:
                return False
            # Basic mitigation against internal IP requests could go here
            return True
        except Exception:
            return False

    def acquire(self, coordinate: RepositoryCoordinate) -> SourceSnapshot:
        """
        Clones the repository and checks out the requested commit.
        Validates commit integrity before returning the snapshot.
        Cleans up the temporary workspace if any step fails.
        """
        if coordinate.provider != "git":
            raise UnsupportedRepositoryProviderError(f"Provider '{coordinate.provider}' is not supported.")

        if not self._validate_url(coordinate.repository_url):
            raise InvalidRepositoryURLError(f"Invalid or unsupported URL scheme: {coordinate.repository_url}")

        # Create isolated workspace directory
        try:
            workspace_dir = tempfile.mkdtemp(dir=self.workspace_root, prefix="repo_")
        except Exception as e:
            raise WorkspaceFailureError(f"Failed to create workspace directory: {e}") from e

        try:
            # Clone repository without checking out HEAD to save time, then fetch specific commit
            logger.info(f"Cloning repository {coordinate.repository_url} into {workspace_dir}")
            
            # Using safe subprocess array, no shell interpolation
            clone_cmd = ["git", "clone", "--no-checkout", coordinate.repository_url, workspace_dir]
            self._run_git_command(clone_cmd, cwd=None, error_cls=RepositoryAcquisitionFailedError)

            # Checkout requested commit
            checkout_cmd = ["git", "checkout", coordinate.requested_commit_sha]
            try:
                self._run_git_command(checkout_cmd, cwd=workspace_dir, error_cls=CheckoutFailedError)
            except CheckoutFailedError as e:
                # Differentiate if the commit wasn't found versus generic checkout failure
                if "did not match any file" in str(e) or "reference is not a tree" in str(e):
                    raise CommitNotFoundError(f"Commit {coordinate.requested_commit_sha} not found in repository.") from e
                raise

            # Verify actual HEAD matches requested SHA
            rev_parse_cmd = ["git", "rev-parse", "HEAD"]
            actual_head = self._run_git_command(rev_parse_cmd, cwd=workspace_dir, error_cls=CommitIntegrityFailureError).strip()
            
            if not actual_head.startswith(coordinate.requested_commit_sha):
                raise CommitIntegrityFailureError(
                    f"Integrity mismatch: Requested {coordinate.requested_commit_sha}, got {actual_head}"
                )

            logger.info(f"Successfully acquired source snapshot for {coordinate.requested_commit_sha}")
            return SourceSnapshot(
                local_path=workspace_dir,
                commit_sha=actual_head,
                repository_identity=coordinate.repository_url
            )

        except Exception as e:
            # Cleanup on failure
            self._cleanup_workspace(workspace_dir)
            
            # Translate common fatal git errors if not already wrapped
            if isinstance(e, RepositoryAcquisitionFailedError):
                error_str = str(e).lower()
                if "not found" in error_str or "does not exist" in error_str:
                    raise RepositoryNotFoundError(f"Repository not found: {coordinate.repository_url}") from e
                    
            raise

    def _run_git_command(self, cmd: list, cwd: Optional[str], error_cls: type) -> str:
        """Executes a git command safely and handles timeouts/errors."""
        try:
            result = subprocess.run(
                cmd,
                cwd=cwd,
                capture_output=True,
                text=True,
                timeout=self.timeout,
                check=False
            )
            if result.returncode != 0:
                raise error_cls(f"Git command failed: {' '.join(cmd)}\nError: {result.stderr.strip()}")
            return result.stdout
        except subprocess.TimeoutExpired as e:
            raise RepositoryTimeoutError(f"Git command timed out after {self.timeout}s: {' '.join(cmd)}") from e
        except OSError as e:
            raise error_cls(f"Failed to execute git command: {e}") from e

    def _cleanup_workspace(self, workspace_dir: str):
        """Removes the workspace directory."""
        try:
            if os.path.exists(workspace_dir):
                # Handle Windows permissions issues with .git folder
                def handle_remove_readonly(func, path, exc_info):
                    import stat
                    os.chmod(path, stat.S_IWRITE)
                    func(path)
                
                shutil.rmtree(workspace_dir, onerror=handle_remove_readonly)
        except Exception as e:
            logger.warning(f"Failed to cleanup workspace {workspace_dir}: {e}")
