"""Chat with an AI model from Anthropic, OpenAI or Gemini.

A chat keeps its own history, so follow-up messages in the same session
see what was said before. The API keys come from the environment:
ANTHROPIC_API_KEY, OPENAI_API_KEY and GEMINI_API_KEY.
"""
import os
from dataclasses import dataclass

KEY_ENV = {
    "anthropic": "ANTHROPIC_API_KEY",
    "openai": "OPENAI_API_KEY",
    "gemini": "GEMINI_API_KEY",
}


def is_configured(provider: str) -> bool:
    env = KEY_ENV.get((provider or "").lower())
    return bool(env and os.environ.get(env))


@dataclass
class UserMessage:
    text: str


class LlmChat:
    def __init__(self, session_id: str = "", system_message: str = "", api_key: str = None):
        self.session_id = session_id
        self.provider = "anthropic"
        self.model = "claude-sonnet-4-5-20250929"
        self._api_key = api_key
        self._messages = [{"role": "system", "content": system_message}] if system_message else []

    def with_model(self, provider: str, model: str) -> "LlmChat":
        self.provider = (provider or "anthropic").lower()
        self.model = model
        return self

    async def send_message(self, message: UserMessage) -> str:
        from litellm import acompletion

        env = KEY_ENV.get(self.provider)
        api_key = self._api_key or (os.environ.get(env) if env else None)
        if not api_key:
            raise RuntimeError(f"{env or self.provider.upper() + '_API_KEY'} is not set")

        self._messages.append({"role": "user", "content": message.text})
        response = await acompletion(
            model=f"{self.provider}/{self.model}",
            messages=self._messages,
            api_key=api_key,
        )
        text = response.choices[0].message.content or ""
        self._messages.append({"role": "assistant", "content": text})
        return text
