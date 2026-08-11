"""
Provider-agnostic LLM gateway with multi-provider routing, retry logic, and telemetry.
"""
import json
import logging
import asyncio
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field

from engine.config import EngineConfig
from engine.ai.providers import (
    BaseLLMProvider, GeminiProvider, OpenAIProvider, AnthropicProvider,
    OllamaProvider, MockProvider, ProviderResult
)

logger = logging.getLogger("accessifix.ai.llm_gateway")


class LLMResponse(BaseModel):
    content: str
    parsed: Dict[str, Any]
    tokens_used: int
    model: str
    tier: str
    provider_used: str = "mock"
    prompt_tokens: int = 0
    completion_tokens: int = 0
    latency_ms: float = 0.0
    estimated_cost_usd: float = 0.0
    prompt_sent: str = ""
    system_prompt_sent: str = ""


class LLMGateway:
    """Interacts with LLM APIs with provider fallback, retry, and mock support."""

    def __init__(self, config: EngineConfig):
        self.config = config
        self.providers: Dict[str, BaseLLMProvider] = {
            "gemini": GeminiProvider(),
            "openai": OpenAIProvider(),
            "anthropic": AnthropicProvider(),
            "ollama": OllamaProvider(),
            "mock": MockProvider(),
        }

    async def generate(
        self,
        prompt_template: str,
        context: Dict[str, Any],
        tier: str,
        provider_override: Optional[str] = None,
        model_override: Optional[str] = None,
        api_key_override: Optional[str] = None,
        system_prompt: Optional[str] = None,
        temperature: float = 0.2,
    ) -> LLMResponse:
        """
        Formats prompt with context and calls designated LLM provider with fallback & retries.
        """
        # Fill formatting defaults for prompt templates if missing
        safe_ctx = {
            "framework_directive": "Output standard Vanilla HTML/CSS markup.",
            "custom_instructions_block": "",
            "html_snippet_escaped": context.get("html_snippet", "").replace('"', '\\"'),
            "category": "accessibility",
            "search_engine_impact": "Medium search impact",
            "core_web_vital": "LCP",
            "estimated_time_savings_ms": 100,
            **context
        }
        try:
            formatted_prompt = prompt_template.format(**safe_ctx)
        except Exception:
            formatted_prompt = prompt_template

        target_provider = (provider_override or self.config.llm_provider).lower()
        target_model = model_override or self.config.llm_model
        
        # Resolve API Key
        key = api_key_override or self.config.get_provider_key(target_provider)

        # Fallback to mock if dry_run or missing key (except for mock/ollama)
        if target_provider not in ("mock", "ollama") and (self.config.dry_run or not key):
            logger.info(f"No valid API key for {target_provider} or dry_run enabled. Using MockProvider.")
            target_provider = "mock"

        provider_impl = self.providers.get(target_provider, self.providers["mock"])

        max_attempts = self.config.retry_attempts
        last_error = None

        for attempt in range(max_attempts):
            try:
                res: ProviderResult = await provider_impl.generate(
                    prompt=formatted_prompt,
                    system_prompt=system_prompt,
                    model=target_model,
                    api_key=key,
                    temperature=temperature,
                    max_tokens=1500 if tier == "full_ai" else 600,
                    timeout=self.config.timeout_seconds,
                )

                return LLMResponse(
                    content=res.content,
                    parsed=res.parsed,
                    tokens_used=res.total_tokens,
                    model=res.model_used,
                    tier=tier,
                    provider_used=res.provider_name,
                    prompt_tokens=res.prompt_tokens,
                    completion_tokens=res.completion_tokens,
                    latency_ms=res.latency_ms,
                    estimated_cost_usd=res.estimated_cost_usd,
                    prompt_sent=formatted_prompt,
                    system_prompt_sent=system_prompt or "",
                )

            except Exception as e:
                last_error = e
                logger.warning(f"Attempt {attempt + 1}/{max_attempts} failed for provider {target_provider}: {str(e)}")
                if attempt < max_attempts - 1:
                    await asyncio.sleep(0.5 * (2 ** attempt)) # Exponential backoff

        # If primary provider fails and wasn't mock, try MockProvider before giving up
        if target_provider != "mock":
            logger.warning(f"All retries failed for {target_provider}. Falling back to MockProvider.")
            mock_res = await self.providers["mock"].generate(
                prompt=formatted_prompt,
                system_prompt=system_prompt,
                tier=tier
            )
            return LLMResponse(
                content=mock_res.content,
                parsed=mock_res.parsed,
                tokens_used=mock_res.total_tokens,
                model="mock-fallback",
                tier=tier,
                provider_used="mock",
                prompt_tokens=mock_res.prompt_tokens,
                completion_tokens=mock_res.completion_tokens,
                latency_ms=mock_res.latency_ms,
                estimated_cost_usd=0.0,
                prompt_sent=formatted_prompt,
                system_prompt_sent=system_prompt or "",
            )

        raise RuntimeError(f"LLM generation failed: {str(last_error)}")
