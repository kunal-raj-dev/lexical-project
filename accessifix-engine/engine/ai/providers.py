"""
Multi-provider LLM adapters for Gemini, OpenAI, Anthropic, Ollama, and Mock simulation.
Includes cost calculation pricing tables.
"""
from abc import ABC, abstractmethod
import json
import re
import time
import logging
from typing import Dict, Any, Optional, Tuple
import httpx
from pydantic import BaseModel

logger = logging.getLogger("accessifix.ai.providers")

# Standard token cost table in USD per 1,000 tokens (Input, Output)
COST_PER_1K_TOKENS = {
    # Gemini
    "gemini-1.5-flash": (0.000075, 0.0003),
    "gemini-1.5-pro": (0.00125, 0.005),
    "gemini-2.0-flash": (0.0001, 0.0004),
    # OpenAI
    "gpt-4o-mini": (0.00015, 0.0006),
    "gpt-4o": (0.0025, 0.010),
    "o3-mini": (0.0011, 0.0044),
    # Anthropic
    "claude-3-5-haiku": (0.001, 0.005),
    "claude-3-5-haiku-latest": (0.001, 0.005),
    "claude-3-5-sonnet": (0.003, 0.015),
    "claude-3-5-sonnet-latest": (0.003, 0.015),
    # Ollama / Mock
    "ollama": (0.0, 0.0),
    "mock": (0.0, 0.0),
}


def calculate_cost(model: str, prompt_tokens: int, completion_tokens: int) -> float:
    """Calculates estimated USD cost for a given generation call."""
    key = model.lower()
    rates = (0.0001, 0.0004) # Default fallback rate
    for m_key, m_rates in COST_PER_1K_TOKENS.items():
        if m_key in key:
            rates = m_rates
            break
    
    input_cost = (prompt_tokens / 1000.0) * rates[0]
    output_cost = (completion_tokens / 1000.0) * rates[1]
    return round(input_cost + output_cost, 6)


def extract_json_payload(content: str) -> Dict[str, Any]:
    """Helper to cleanly extract JSON object from markdown or raw text output."""
    if not content or not content.strip():
        return {}
    
    content_clean = content.strip()
    try:
        return json.loads(content_clean)
    except json.JSONDecodeError:
        pass

    # Match JSON block ```json ... ```
    json_match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', content_clean, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group(1))
        except json.JSONDecodeError:
            pass

    # Generic search for first { and last }
    start = content_clean.find("{")
    end = content_clean.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(content_clean[start:end+1])
        except json.JSONDecodeError:
            pass

    return {}


class ProviderResult(BaseModel):
    content: str
    parsed: Dict[str, Any]
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    latency_ms: float
    model_used: str
    provider_name: str
    estimated_cost_usd: float


class BaseLLMProvider(ABC):
    """Abstract interface for LLM execution engine."""

    @abstractmethod
    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        pass


class GeminiProvider(BaseLLMProvider):
    """Google Gemini LLM Integration."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        start_time = time.time()
        selected_model = model or "gemini-1.5-flash"
        if not api_key:
            raise ValueError("Gemini API key is missing.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{selected_model}:generateContent"
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        }

        contents = []
        if system_prompt:
            prompt = f"System Instruction: {system_prompt}\n\nTask:\n{prompt}"
            
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "response_mime_type": "application/json",
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
            }
        }

        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        latency = (time.time() - start_time) * 1000.0
        content = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = extract_json_payload(content)
        
        usage = data.get("usageMetadata", {})
        prompt_tokens = usage.get("promptTokenCount", len(prompt) // 4)
        completion_tokens = usage.get("candidatesTokenCount", len(content) // 4)
        total_tokens = usage.get("totalTokenCount", prompt_tokens + completion_tokens)
        cost = calculate_cost(selected_model, prompt_tokens, completion_tokens)

        return ProviderResult(
            content=content,
            parsed=parsed,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=round(latency, 2),
            model_used=selected_model,
            provider_name="gemini",
            estimated_cost_usd=cost,
        )


class OpenAIProvider(BaseLLMProvider):
    """OpenAI API Provider (GPT-4o, GPT-4o-mini, o3-mini)."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        start_time = time.time()
        selected_model = model or "gpt-4o-mini"
        if not api_key:
            raise ValueError("OpenAI API key is missing.")

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": selected_model,
            "messages": messages,
            "response_format": {"type": "json_object"},
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post("https://api.openai.com/v1/chat/completions", headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        latency = (time.time() - start_time) * 1000.0
        content = data["choices"][0]["message"]["content"]
        parsed = extract_json_payload(content)

        usage = data.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", len(prompt) // 4)
        completion_tokens = usage.get("completion_tokens", len(content) // 4)
        total_tokens = usage.get("total_tokens", prompt_tokens + completion_tokens)
        cost = calculate_cost(selected_model, prompt_tokens, completion_tokens)

        return ProviderResult(
            content=content,
            parsed=parsed,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=round(latency, 2),
            model_used=selected_model,
            provider_name="openai",
            estimated_cost_usd=cost,
        )


class AnthropicProvider(BaseLLMProvider):
    """Anthropic Claude API Provider (Claude 3.5 Sonnet / Haiku)."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        start_time = time.time()
        selected_model = model or "claude-3-5-haiku-latest"
        if not api_key:
            raise ValueError("Anthropic API key is missing.")

        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }

        payload = {
            "model": selected_model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        if system_prompt:
            payload["system"] = system_prompt

        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post("https://api.anthropic.com/v1/messages", headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()

        latency = (time.time() - start_time) * 1000.0
        content = data["content"][0]["text"]
        parsed = extract_json_payload(content)

        usage = data.get("usage", {})
        prompt_tokens = usage.get("input_tokens", len(prompt) // 4)
        completion_tokens = usage.get("output_tokens", len(content) // 4)
        total_tokens = prompt_tokens + completion_tokens
        cost = calculate_cost(selected_model, prompt_tokens, completion_tokens)

        return ProviderResult(
            content=content,
            parsed=parsed,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=round(latency, 2),
            model_used=selected_model,
            provider_name="anthropic",
            estimated_cost_usd=cost,
        )


class OllamaProvider(BaseLLMProvider):
    """Local Ollama / OpenAI-compatible local model integration."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        start_time = time.time()
        selected_model = model or "llama3"
        base_url = api_key if (api_key and api_key.startswith("http")) else "http://localhost:11434/v1"
        endpoint = f"{base_url.rstrip('/')}/chat/completions"

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": selected_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
        }

        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(endpoint, json=payload)
            resp.raise_for_status()
            data = resp.json()

        latency = (time.time() - start_time) * 1000.0
        content = data["choices"][0]["message"]["content"]
        parsed = extract_json_payload(content)

        usage = data.get("usage", {})
        prompt_tokens = usage.get("prompt_tokens", len(prompt) // 4)
        completion_tokens = usage.get("completion_tokens", len(content) // 4)
        total_tokens = prompt_tokens + completion_tokens

        return ProviderResult(
            content=content,
            parsed=parsed,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=round(latency, 2),
            model_used=selected_model,
            provider_name="ollama",
            estimated_cost_usd=0.0,
        )


class MockProvider(BaseLLMProvider):
    """High-fidelity mock provider for zero-token local testing."""

    async def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        model: Optional[str] = None,
        api_key: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 1500,
        timeout: float = 30.0,
    ) -> ProviderResult:
        start_time = time.time()
        time.sleep(0.05) # Simulate minor non-blocking delay

        # Extract rule from prompt context if possible
        rule_match = re.search(r'Rule:\s*([^\n\r]+)', prompt)
        rule_id = rule_match.group(1).strip() if rule_match else "wcag-rule"

        # Generate intelligent mock response tailored to rule
        if "color-contrast" in rule_id.lower():
            parsed = {
                "title": "Enhance text contrast ratio to WCAG 2.1 AA (4.5:1)",
                "explanation": "The current text color provides insufficient contrast against its background, degrading readability for low-vision users.",
                "rootCause": "Contrast ratio 2.1:1 fails minimum 4.5:1 threshold.",
                "suggestedBefore": "<p style=\"color: #999;\">Low contrast caption</p>",
                "suggestedAfter": "<p style=\"color: #111827;\">High contrast caption</p>",
                "confidence": 0.95,
                "requiresManualReview": False,
                "validationSteps": ["Inspect in dev tools", "Verify 4.5:1 ratio with color picker"],
                "wcagLink": "https://www.w3.org/WAI/WCAG21/quickref/#contrast-minimum"
            }
        elif "image-alt" in rule_id.lower() or "alt" in rule_id.lower():
            parsed = {
                "title": "Add descriptive alternate text to image",
                "explanation": "Images without alt text cannot be communicated to screen reader users.",
                "rootCause": "Missing alt attribute on informative image.",
                "suggestedBefore": "<img src=\"hero.jpg\">",
                "suggestedAfter": "<img src=\"hero.jpg\" alt=\"AccessiFix dashboard overview showing scan metrics\">",
                "confidence": 0.92,
                "requiresManualReview": True,
                "validationSteps": ["Verify image purpose", "Check screen reader announcement"],
                "wcagLink": "https://www.w3.org/WAI/WCAG21/quickref/#non-text-content"
            }
        else:
            parsed = {
                "title": f"Remediate {rule_id} accessibility violation",
                "explanation": f"Structural fix to satisfy WCAG guidelines for {rule_id}.",
                "rootCause": "Element lacks required accessibility markup.",
                "suggestedBefore": "<div>Clickable element</div>",
                "suggestedAfter": "<button type=\"button\" class=\"btn-primary\">Clickable element</button>",
                "confidence": 0.90,
                "requiresManualReview": False,
                "validationSteps": ["Verify keyboard focus", "Check screen reader role"],
                "wcagLink": "https://www.w3.org/WAI/WCAG21/quickref/"
            }

        content = json.dumps(parsed, indent=2)
        latency = (time.time() - start_time) * 1000.0

        return ProviderResult(
            content=content,
            parsed=parsed,
            prompt_tokens=len(prompt) // 4,
            completion_tokens=len(content) // 4,
            total_tokens=(len(prompt) + len(content)) // 4,
            latency_ms=round(latency, 2),
            model_used=model or "mock-simulation-engine",
            provider_name="mock",
            estimated_cost_usd=0.0,
        )
