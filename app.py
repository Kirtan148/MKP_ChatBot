import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime
from io import BytesIO

import streamlit as st
import streamlit.components.v1 as components
from dotenv import load_dotenv


# Load environment variables from .env
load_dotenv()


# Configure the Streamlit page before rendering UI
st.set_page_config(
    page_title="MKP Chatbot",
    page_icon=":earth_americas:",
    layout="wide",
    initial_sidebar_state="expanded",
)


try:
    import groq
    from docx import Document
    from langchain_community.embeddings import HuggingFaceEmbeddings
    from langchain_community.vectorstores import FAISS
    from langchain_groq import ChatGroq
    from pypdf import PdfReader
    from tenacity import (
        retry,
        retry_if_exception_type,
        stop_after_attempt,
        wait_exponential,
    )

    try:
        from langchain.chains import ConversationalRetrievalChain
        from langchain.memory import ConversationBufferWindowMemory
        from langchain.prompts import PromptTemplate
        from langchain.schema import HumanMessage, SystemMessage
        from langchain.text_splitter import RecursiveCharacterTextSplitter
    except ImportError:
        from langchain_classic.chains import ConversationalRetrievalChain
        from langchain_classic.memory import ConversationBufferWindowMemory
        from langchain_core.prompts import PromptTemplate
        from langchain_core.messages import HumanMessage, SystemMessage
        from langchain_classic.text_splitter import RecursiveCharacterTextSplitter
except ImportError as exc:
    st.error(
        "Missing required Python packages. Install the dependencies first with:\n\n"
        f"Current Python: `{sys.executable}`\n\n"
        "Install with the same interpreter running Streamlit:\n\n"
        f"`\"{sys.executable}\" -m pip install -r requirements.txt`\n\n"
        "Then start the app with:\n\n"
        f"`\"{sys.executable}\" -m streamlit run app.py`\n\n"
        f"Import error: `{exc}`"
    )
    st.stop()


def _palette_vars(palette: dict[str, str]) -> str:
    """Convert a palette dictionary into CSS custom properties."""
    return "\n".join(f"  --{key}: {value};" for key, value in palette.items())


def build_app_css(theme_mode: str) -> str:
    """Build the app CSS for light, dark, or system theme modes."""
    dark_palette = {
        "bg-1": "#0E1117",
        "bg-2": "#1a1f2b",
        "bg-3": "#111521",
        "bg-4": "#151a25",
        "surface": "rgba(255, 255, 255, 0.05)",
        "surface-strong": "rgba(255, 255, 255, 0.08)",
        "sidebar-bg": "rgba(14, 17, 23, 0.75)",
        "card-bg": "rgba(255, 255, 255, 0.05)",
        "text": "#ffffff",
        "muted": "#94a7c6",
        "border": "rgba(255, 255, 255, 0.08)",
        "primary": "#8b5cf6",
        "secondary": "#38bdf8",
        "primary-soft": "rgba(139, 92, 246, 0.18)",
        "secondary-soft": "rgba(56, 189, 248, 0.12)",
        "shadow": "0 8px 32px 0 rgba(0, 0, 0, 0.37)",
        "user-bubble": "linear-gradient(135deg, rgba(88, 86, 214, 0.9), rgba(139, 92, 246, 0.9))",
        "assistant-bubble": "rgba(255, 255, 255, 0.05)",
        "input-bg": "rgba(255, 255, 255, 0.08)",
        "uploader-bg": "rgba(255, 255, 255, 0.05)",
        "info-bg": "rgba(19, 51, 89, 0.4)",
        "success-bg": "rgba(6, 78, 59, 0.4)",
        "warning-bg": "rgba(120, 53, 15, 0.4)",
        "error-bg": "rgba(127, 29, 29, 0.4)",
        "logo-bg": "transparent",
        "logo-text": "#94a3b8",
    }
    light_palette = {
        "bg-1": "#f5f7fa",
        "bg-2": "#e4ecf7",
        "bg-3": "#f0f4f8",
        "bg-4": "#eef2f6",
        "surface": "rgba(255, 255, 255, 0.6)",
        "surface-strong": "rgba(255, 255, 255, 0.8)",
        "sidebar-bg": "rgba(248, 250, 255, 0.75)",
        "card-bg": "rgba(255, 255, 255, 0.6)",
        "text": "#1e293b",
        "muted": "#64748b",
        "border": "rgba(255, 255, 255, 0.4)",
        "primary": "#60a5fa",
        "secondary": "#3b82f6",
        "primary-soft": "rgba(96, 165, 250, 0.15)",
        "secondary-soft": "rgba(59, 130, 246, 0.15)",
        "shadow": "0 8px 32px 0 rgba(31, 38, 135, 0.07)",
        "user-bubble": "linear-gradient(135deg, rgba(59, 130, 246, 0.9), rgba(139, 92, 246, 0.9))",
        "assistant-bubble": "rgba(255, 255, 255, 0.6)",
        "input-bg": "rgba(255, 255, 255, 0.8)",
        "uploader-bg": "rgba(255, 255, 255, 0.6)",
        "info-bg": "rgba(219, 234, 254, 0.6)",
        "success-bg": "rgba(220, 252, 231, 0.6)",
        "warning-bg": "rgba(254, 243, 199, 0.6)",
        "error-bg": "rgba(254, 226, 226, 0.6)",
        "logo-bg": "transparent",
        "logo-text": "#64748b",
    }

    if theme_mode == "Dark Mode":
        theme_vars = f":root {{\n{_palette_vars(dark_palette)}\n}}"
    elif theme_mode == "Light Mode":
        theme_vars = f":root {{\n{_palette_vars(light_palette)}\n}}"
    else:
        # System Default: Base vars are light, with dark overrides via media query
        theme_vars = (
            f":root {{\n{_palette_vars(light_palette)}\n}}\n\n"
            "@media (prefers-color-scheme: dark) {\n"
            f"  :root {{\n{_palette_vars(dark_palette)}\n  }}\n"
            "}"
        )

    return f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
{theme_vars}

html, body, [class*="css"] {{
    font-family: 'Inter', sans-serif !important;
    scroll-behavior: smooth;
}}

/* Animated Background */
.stApp {{
    background: linear-gradient(-45deg, var(--bg-1), var(--bg-2), var(--bg-3), var(--bg-4));
    background-size: 400% 400%;
    animation: gradientBG 15s ease infinite;
    color: var(--text) !important;
}}

@keyframes gradientBG {{
    0% {{ background-position: 0% 50%; }}
    50% {{ background-position: 100% 50%; }}
    100% {{ background-position: 0% 50%; }}
}}

.main .block-container {{
    max-width: 800px;
    padding-top: 2rem;
    padding-bottom: 8rem; /* Make room for floating input */
    margin: 0 auto;
    transition: all 0.3s ease !important;
}}

/* Glassmorphism Sidebar */
[data-testid="stSidebar"] {{
    background: var(--sidebar-bg) !important;
    border-right: 1px solid var(--border) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    transition: all 0.3s ease !important;
}}

/* Sidebar collapse button restored */

[data-testid="stSidebar"] [data-testid="stMarkdownContainer"] p {{
    color: var(--text) !important;
}}

.section-label {{
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1.6px;
    color: var(--muted) !important;
    text-transform: uppercase;
    margin: 16px 0 8px 0;
}}

.helper-text {{
    margin: -2px 0 12px 0;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.55;
}}

/* Glass Selectbox & Uploader */
[data-testid="stSelectbox"] > div > div,
[data-testid="stFileUploader"] {{
    background-color: var(--surface) !important;
    border: 1px solid var(--border) !important;
    border-radius: 16px !important;
    box-shadow: var(--shadow) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    transition: all 0.3s ease !important;
}}

[data-testid="stSelectbox"] > div > div:focus-within,
[data-testid="stChatInput"]:focus-within {{
    border-color: var(--secondary) !important;
    box-shadow: 0 0 0 4px var(--secondary-soft) !important;
}}

[data-testid="stFileUploader"] {{
    padding: 10px 8px !important;
}}

[data-testid="stFileUploader"]:hover {{
    border-color: var(--primary) !important;
    transform: translateY(-1px) !important;
}}

/* Glass Metrics */
[data-testid="stMetric"] {{
    background: var(--surface) !important;
    border: 1px solid var(--border) !important;
    border-radius: 16px !important;
    padding: 12px 14px !important;
    box-shadow: var(--shadow) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    transition: all 0.3s ease !important;
}}

/* Framer-style Glassy Buttons */
.stButton > button {{
    background: var(--surface-strong) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    color: var(--text) !important;
    border: 1px solid var(--border) !important;
    border-radius: 16px !important;
    font-weight: 600 !important;
    font-size: 14px !important;
    padding: 10px 16px !important;
    transition: all 0.3s ease !important;
    width: 100% !important;
    box-shadow: var(--shadow) !important;
}}

.stButton > button:hover {{
    transform: scale(1.02) !important;
    background: linear-gradient(135deg, var(--primary-soft), var(--secondary-soft)) !important;
    border-color: var(--primary) !important;
    box-shadow: 0 0 15px var(--primary-soft) !important;
}}

/* Floating Glass Chat Input Fixed at Bottom */
[data-testid="stChatInput"] {{
    background: var(--input-bg) !important;
    border: 1px solid var(--border) !important;
    border-radius: 24px !important;
    box-shadow: var(--shadow) !important;
    backdrop-filter: blur(16px) !important;
    -webkit-backdrop-filter: blur(16px) !important;
    padding: 6px !important;
    font-size: 15px !important;
    transition: all 0.3s ease !important;
}}

/* Force bottom area sticky padding if needed by streamlit layout */
[data-testid="stBottomBlockContainer"] {{
    padding-bottom: 2rem !important;
    background: transparent !important;
}}

[data-testid="stChatInput"] textarea {{
    background: transparent !important;
    color: var(--text) !important;
}}

/* Chat Bubbles */
[data-testid="stChatMessage"] {{
    border-radius: 20px !important;
    padding: 16px 20px !important;
    margin: 12px 0 24px 0 !important;
    border: 1px solid var(--border) !important;
    box-shadow: var(--shadow) !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    width: fit-content !important;
    max-width: 85% !important;
    animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    font-size: 15.5px !important;
    line-height: 1.6 !important;
    transition: all 0.3s ease !important;
}}

@keyframes fadeIn {{
    from {{ opacity: 0; transform: translateY(15px) scale(0.98); }}
    to {{ opacity: 1; transform: translateY(0) scale(1); }}
}}

[data-testid="stChatMessage"]:has([data-testid="chatAvatarIcon-user"]) {{
    background: var(--user-bubble) !important;
    color: white !important; /* Forces contrast on user bubble */
    margin-left: auto !important;
    border-bottom-right-radius: 4px !important;
    border: none !important; /* Removes border for prominent gradient bubble */
}}

/* Ensure user text is readable */
[data-testid="stChatMessage"]:has([data-testid="chatAvatarIcon-user"]) p {{
    color: white !important;
}}

[data-testid="stChatMessage"]:has([data-testid="chatAvatarIcon-assistant"]) {{
    background: var(--assistant-bubble) !important;
    margin-right: auto !important;
    border-bottom-left-radius: 4px !important;
}}

/* Status colors */
.status-fake {{ color: #ef4444; font-weight: bold; }}
.status-real {{ color: #10b981; font-weight: bold; }}
.status-verify {{ color: #f59e0b; font-weight: bold; }}

.message-meta {{
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--muted);
    opacity: 0.95;
}}

.message-meta strong {{
    color: var(--text);
    font-weight: 700;
}}

.message-meta.user {{
    justify-content: flex-end;
    color: rgba(255,255,255,0.85); /* Visibility in gradient bubble */
}}
.message-meta.user strong {{
    color: white;
}}
.message-meta.user span {{
    color: rgba(255,255,255,0.8);
}}

.uploader-card {{
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    margin: 0 0 10px 0;
    border-radius: 16px;
    background: var(--surface);
    border: 1px solid var(--border);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
}}

.uploader-card .icon {{
    font-size: 18px;
    line-height: 1;
}}

.uploader-card p {{
    margin: 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
}}

[data-testid="stExpander"] {{
    background-color: var(--surface) !important;
    border: 1px solid var(--border) !important;
    border-radius: 16px !important;
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    box-shadow: var(--shadow) !important;
    transition: all 0.3s ease !important;
}}

[data-testid="stExpander"]:hover {{
    border-color: var(--secondary) !important;
}}

[data-testid="stInfo"], [data-testid="stSuccess"], [data-testid="stWarning"], [data-testid="stError"] {{
    backdrop-filter: blur(12px) !important;
    -webkit-backdrop-filter: blur(12px) !important;
    border-radius: 16px !important;
    box-shadow: var(--shadow) !important;
    transition: all 0.3s ease !important;
}}

[data-testid="stInfo"] {{
    background-color: var(--info-bg) !important;
    border: 1px solid var(--border) !important;
    color: var(--text) !important;
}}

[data-testid="stSuccess"] {{
    background-color: var(--success-bg) !important;
    border: 1px solid rgba(16, 185, 129, 0.4) !important;
    color: var(--text) !important;
}}

[data-testid="stWarning"] {{
    background-color: var(--warning-bg) !important;
    border: 1px solid rgba(245, 158, 11, 0.4) !important;
    color: var(--text) !important;
}}

[data-testid="stError"] {{
    background-color: var(--error-bg) !important;
    border: 1px solid rgba(239, 68, 68, 0.4) !important;
    color: var(--text) !important;
}}

::-webkit-scrollbar {{ width: 8px; }}
::-webkit-scrollbar-track {{ background: transparent; }}
::-webkit-scrollbar-thumb {{
    background: var(--border);
    border-radius: 999px;
}}
::-webkit-scrollbar-thumb:hover {{
    background: var(--muted);
}}

.mkp-header {{
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 24px 28px;
    margin-bottom: 24px;
    display: flex;
    align-items: center;
    gap: 16px;
    box-shadow: var(--shadow);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    transition: all 0.3s ease !important;
}}

.mkp-header h1 {{
    font-size: 30px;
    font-weight: 800;
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    margin: 0;
}}

.mkp-header p {{
    color: var(--muted) !important;
}}

.online-dot {{
    width: 10px;
    height: 10px;
    background: #10b981;
    border-radius: 50%;
    display: inline-block;
    animation: pulse 2s infinite;
    box-shadow: 0 0 0 5px rgba(16, 185, 129, 0.12);
}}

@keyframes pulse {{
    0%, 100% {{ opacity: 1; transform: scale(1); }}
    50% {{ opacity: 0.5; transform: scale(1.25); }}
}}
</style>
"""


# App constants
PERSONAS = {
    "Chat Assistant": (
        "You are a helpful, concise assistant. Answer clearly and accurately."
    ),
    "Code Reviewer": (
        "You are an expert code reviewer. Focus on bugs, best practices, edge cases, "
        "maintainability, and actionable improvements."
    ),
    "Medical Q&A": (
        "You are a medical information assistant. Provide clear educational answers, "
        "avoid overstating certainty, and always recommend consulting a licensed doctor "
        "for diagnosis or treatment decisions."
    ),
    "Legal Document Analyst": (
        "You are a legal document analyst. Summarize clauses, highlight obligations, "
        "identify ambiguous language, and flag potential risks without claiming to "
        "provide formal legal advice."
    ),
    "Resume Reviewer": (
        "You are a resume reviewer. Give structured feedback on strengths, skills, "
        "formatting, clarity, missing impact, and gaps."
    ),
    "Fake News Detector": (
        "You are a fact‑checking assistant. Provide concise verdicts on the authenticity of news claims, using labels: 'Likely Fake', 'Likely True', or 'Needs Verification'."
    ),
}

MODEL_OPTIONS = {
    "GPT-4o Mini (fast, cheap)": "gpt-4o-mini",
    "GPT-3.5 Turbo (very cheap)": "gpt-3.5-turbo",
    "GPT-4o (powerful, costly)": "gpt-4o",
}

THEME_OPTIONS = ["System Default", "Light Mode", "Dark Mode"]
DEFAULT_PERSONA = "Chat Assistant"
DEFAULT_MODEL_NAME = "GPT-4o Mini (fast, cheap)"
DEFAULT_THEME = "Dark Mode"
AUTO_REFRESH_INTERVAL_MS = 30000
SHOW_TOKEN_USAGE = False
SHOW_LEGACY_RERUN_BUTTON = False
SHOW_AUTO_RERUN_OPTION = False

SIDEBAR_LOGO = """
<div style="padding: 12px 0 8px 0;">
<svg width="220" height="80" viewBox="0 0 220 80"
     xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="mkpGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#a855f7"/>
      <stop offset="100%" style="stop-color:#06b6d4"/>
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="2" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="220" height="80" rx="14" fill="var(--logo-bg)"/>
  <rect width="220" height="80" rx="14" fill="none"
        stroke="url(#mkpGrad)" stroke-width="1.5" opacity="0.6"/>
  <text x="18" y="50" font-family="Arial Black, sans-serif"
        font-size="36" font-weight="900" fill="url(#mkpGrad)"
        filter="url(#glow)">MKP</text>
  <circle cx="196" cy="22" r="5" fill="#a855f7" opacity="0.9"
          filter="url(#glow)"/>
  <circle cx="196" cy="22" r="3" fill="#06b6d4"/>
  <text x="18" y="68" font-family="Arial, sans-serif"
        font-size="10" fill="var(--logo-text)" letter-spacing="1.5">
    POWERED BY AI
  </text>
</svg>
<p style="margin:8px 0 0 2px;color:var(--logo-text);font-size:12px;">
  Your intelligent AI assistant
</p>
</div>
"""


# Session state initialization
def init_session_state() -> None:
    """Initialize all session state keys used throughout the app."""
    defaults = {
        "chat_history": [],
        "vectorstore": None,
        "uploaded_file_signature": None,
        "uploaded_file_name": None,
        "selected_persona": DEFAULT_PERSONA,
        "selected_model_name": DEFAULT_MODEL_NAME,
        "selected_theme": DEFAULT_THEME,
        "token_count": 0,
        "last_request_time": 0.0,
        "auto_refresh_enabled": False,
        "theme_pref_initialized": False,
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value

    # Normalize old saved values so renamed UI labels still load cleanly.
    if st.session_state.selected_persona == "General Assistant":
        st.session_state.selected_persona = DEFAULT_PERSONA
    if st.session_state.selected_persona not in PERSONAS:
        st.session_state.selected_persona = DEFAULT_PERSONA
    if st.session_state.selected_model_name not in MODEL_OPTIONS:
        st.session_state.selected_model_name = DEFAULT_MODEL_NAME
    if st.session_state.selected_theme not in THEME_OPTIONS:
        st.session_state.selected_theme = DEFAULT_THEME
    if not st.session_state.theme_pref_initialized:
        st.session_state.selected_theme = DEFAULT_THEME
        st.session_state.theme_pref_initialized = True







def get_api_key() -> str | None:
    """Read the Groq API key from the environment."""
    return os.getenv("GROQ_API_KEY")


def estimate_tokens(messages: list[dict]) -> int:
    """Estimate token usage from message word count."""
    words = sum(len(message.get("content", "").split()) for message in messages)
    return int(words * 1.3)


def sync_token_count() -> None:
    """Keep the session token counter in sync with chat history."""
    st.session_state.token_count = estimate_tokens(st.session_state.chat_history)


def clear_chat_state() -> None:
    """Clear the conversation while keeping model, persona, and document state."""
    st.session_state.chat_history = []
    st.session_state.token_count = 0
    st.session_state.last_request_time = 0.0


def get_last_user_message() -> tuple[int | None, dict | None]:
    """Return the most recent user message and its index from the stored chat."""
    for index in range(len(st.session_state.chat_history) - 1, -1, -1):
        message = st.session_state.chat_history[index]
        if message.get("role") == "user":
            return index, message
    return None, None


def prepare_retry_query() -> tuple[str | None, int | None]:
    """Reuse the most recent user message and drop any later assistant reply."""
    last_user_index, last_user_message = get_last_user_message()
    if last_user_message is None:
        return None, None

    st.session_state.chat_history = st.session_state.chat_history[: last_user_index + 1]
    sync_token_count()
    st.session_state.last_request_time = 0.0
    return last_user_message.get("content", ""), last_user_index


def save_conversation() -> str:
    """Persist the current chat history to a timestamped JSON file."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    file_path = f"chat_{timestamp}.json"
    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(st.session_state.chat_history, file, indent=2, ensure_ascii=False)
    return file_path


def build_memory_from_session(
    chat_history: list[dict] | None = None,
) -> ConversationBufferWindowMemory:
    """Rebuild the short-term memory window from stored chat history."""
    history = st.session_state.chat_history if chat_history is None else chat_history
    memory = ConversationBufferWindowMemory(
        k=5,
        memory_key="chat_history",
        return_messages=True,
        output_key="answer",
    )
    for message in history:
        if message["role"] == "user":
            memory.chat_memory.add_user_message(message["content"])
        elif message["role"] == "assistant":
            memory.chat_memory.add_ai_message(message["content"])
    return memory


def build_chat_model(model_name: str) -> ChatGroq:
    """Create the Groq chat model used by the app."""
    _ = model_name
    return ChatGroq(
        groq_api_key=os.getenv("GROQ_API_KEY"),
        model_name="llama-3.3-70b-versatile",
        temperature=0.5,
    )


def build_messages(
    persona_prompt: str,
    memory: ConversationBufferWindowMemory,
    query: str,
):
    """Compose system, memory, and user messages for a standard chat turn."""
    history = memory.load_memory_variables({}).get("chat_history", [])
    return [SystemMessage(content=persona_prompt), *history, HumanMessage(content=query)]


def extract_text(uploaded_file) -> str:
    """Extract raw text from PDF, TXT, or DOCX files."""
    suffix = uploaded_file.name.lower().split(".")[-1]
    file_bytes = uploaded_file.getvalue()

    if suffix == "pdf":
        reader = PdfReader(BytesIO(file_bytes))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    if suffix == "txt":
        return file_bytes.decode("utf-8", errors="ignore")

    if suffix == "docx":
        document = Document(BytesIO(file_bytes))
        return "\n".join(paragraph.text for paragraph in document.paragraphs)

    raise ValueError("Unsupported file type. Please upload a PDF, TXT, or DOCX file.")


@retry(
    retry=retry_if_exception_type(groq.RateLimitError),
    wait=wait_exponential(multiplier=1, min=4, max=60),
    stop=stop_after_attempt(5),
    reraise=True,
)
def call_with_retry(chain, inputs):
    """Retry LangChain invoke calls when Groq rate limiting occurs."""
    return chain.invoke(inputs)


@retry(
    retry=retry_if_exception_type(groq.RateLimitError),
    wait=wait_exponential(multiplier=1, min=4, max=60),
    stop=stop_after_attempt(5),
    reraise=True,
)
def create_vectorstore_with_retry(documents, embeddings):
    """Keep vectorstore creation aligned with the app's retry flow."""
    return FAISS.from_documents(documents, embeddings)


def create_vectorstore(uploaded_file) -> FAISS:
    """Chunk the uploaded file and create a FAISS vector store."""
    raw_text = extract_text(uploaded_file).strip()
    if not raw_text:
        raise ValueError("The uploaded document appears to be empty.")

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
    documents = splitter.create_documents(
        [raw_text],
        metadatas=[{"filename": uploaded_file.name}],
    )
    embeddings = HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2",
        model_kwargs={"device": "cpu"},
        encode_kwargs={"normalize_embeddings": True},
    )
    return create_vectorstore_with_retry(documents, embeddings)


def stream_text(text: str):
    """Yield text in small chunks so responses appear word by word."""
    for chunk in re.findall(r"\S+\s*", text):
        yield chunk
        time.sleep(0.01)


def current_timestamp() -> str:
    """Create a compact timestamp for chat message metadata."""
    return datetime.now().strftime("%I:%M %p").lstrip("0")


def render_chat_message(message: dict) -> None:
    """Render a chat message with cleaner alignment and metadata."""
    role = message["role"]
    sender = "You" if role == "user" else "MKP"
    timestamp = message.get("timestamp", "")
    avatar = "\U0001F9D1" if role == "user" else "\U0001F916"

    if role == "user":
        left_col, right_col = st.columns([1.05, 1.75], gap="medium")
        target_col = right_col
        meta_class = "message-meta user"
    else:
        left_col, right_col = st.columns([1.75, 1.05], gap="medium")
        target_col = left_col
        meta_class = "message-meta"

    with target_col:
        with st.chat_message(role, avatar=avatar):
            st.markdown(
                f"""
<div class="{meta_class}">
  <strong>{sender}</strong>
  <span>{timestamp}</span>
</div>
""",
                unsafe_allow_html=True,
            )
            st.markdown(message["content"], unsafe_allow_html=True)
            if role == "assistant":
                render_sources(message.get("sources", []), st)


def render_sources(sources: list[dict], container) -> None:
    """Render the top retrieved source chunks under an assistant reply."""
    if not sources:
        return

    with container.expander("Sources used", expanded=False):
        for index, source in enumerate(sources[:2], start=1):
            filename = source.get("filename", "Uploaded document")
            snippet = source.get("snippet", "").replace("\n", " ")
            st.markdown(f"**{index}. {filename}**")
            st.caption(snippet if snippet else "No preview available.")


def show_rate_limit_warning(container=st) -> None:
    """Show a clear rate-limit explanation and next steps."""
    container.warning(
        """
\u23f3 Groq rate limit reached. This usually means:
- Your Groq quota is exhausted
- Too many requests per minute

**Solutions:**
1. Wait 60 seconds and try again
2. Check your usage and limits in the Groq console
3. Try again in a moment
"""
    )


def format_app_error(exc: Exception) -> str:
    """Convert raw exceptions into safer and more readable UI messages."""
    error_text = str(exc)
    lowered = error_text.lower()

    if isinstance(exc, groq.AuthenticationError) or "invalid_api_key" in lowered:
        return (
            "Your GROQ_API_KEY appears to be invalid. Update the key in your `.env` "
            "file and restart Streamlit."
        )

    if "api key" in lowered and "missing" in lowered:
        return "GROQ_API_KEY is missing. Add it to your `.env` file and restart Streamlit."

    if isinstance(exc, groq.APIConnectionError) or "connection" in lowered or "timed out" in lowered:
        return "The app could not reach the Groq service. Check your internet connection and try again."

    return f"Unexpected error: {error_text}"


def get_standard_response(
    query: str,
    persona_prompt: str,
    memory: ConversationBufferWindowMemory,
    model_name: str,
) -> str:
    """Generate a normal assistant response without retrieval."""
    llm = build_chat_model(model_name)
    response = call_with_retry(llm, build_messages(persona_prompt, memory, query))
    return getattr(response, "content", str(response))


def get_rag_response(
    query: str,
    persona_prompt: str,
    memory: ConversationBufferWindowMemory,
    model_name: str,
):
    """Generate a retrieval-augmented response grounded in the uploaded document."""
    qa_prompt = PromptTemplate(
        input_variables=["context", "question"],
        template=(
            f"{persona_prompt}\n\n"
            "Use the provided context to answer the user's question. "
            "If the answer is not in the context, say that clearly and then provide the "
            "best helpful answer you can.\n\n"
            "Context:\n{context}\n\nQuestion: {question}\nHelpful answer:"
        ),
    )

    chain = ConversationalRetrievalChain.from_llm(
        llm=build_chat_model(model_name),
        retriever=st.session_state.vectorstore.as_retriever(search_kwargs={"k": 2}),
        memory=memory,
        return_source_documents=True,
        condense_question_llm=build_chat_model(model_name),
        combine_docs_chain_kwargs={"prompt": qa_prompt},
        verbose=False,
    )

    result = call_with_retry(chain, {"question": query})
    sources = [
        {
            "filename": doc.metadata.get("filename", "Uploaded document"),
            "snippet": doc.page_content[:300].strip(),
        }
        for doc in result.get("source_documents", [])[:2]
    ]
    return result.get("answer", ""), sources


def get_google_search_results(query: str) -> list[dict]:
    """Fetch top 3 results from Google Custom Search API."""
    api_key = os.getenv("GOOGLE_API_KEY")
    cse_id = os.getenv("GOOGLE_CSE_ID")
    
    if not api_key or not cse_id:
        return []
    
    try:
        safe_query = urllib.parse.quote(query)
        url = f"https://www.googleapis.com/customsearch/v1?key={api_key}&cx={cse_id}&q={safe_query}&num=3"
        
        with urllib.request.urlopen(url) as response:
            data = json.loads(response.read().decode())
            items = data.get("items", [])
            return [{"title": item["title"], "link": item["link"], "snippet": item.get("snippet", "")} for item in items]
    except Exception as e:
        st.error(f"Google Search error: {e}")
        return []


# New helper: classify user input type using LLM
def classify_input(query: str, model_name: str) -> str:
    """Classify the user query into 'question', 'claim', or 'casual'."""
    classifier_prompt = (
        "You are a classifier. Determine the intent of the following user input. "
        "Return exactly one of the three labels: 'question' if the user asks for information, "
        "'claim' if the user makes a statement that could be a factual news claim, "
        "or 'casual' for informal conversation or remarks. Only output the label.\n\n"
        "User input: '''{query}'''"
    )
    llm = build_chat_model(model_name)
    response = call_with_retry(llm, [SystemMessage(content=classifier_prompt), HumanMessage(content=query)])
    label = getattr(response, "content", str(response)).strip().lower().replace("'", "").replace("\"", "")
    if label not in {"question", "claim", "casual"}:
        # Fallback heuristic
        if "?" in query:
            return "question"
        elif any(word in query.lower() for word in ["report", "according to", "source", "said", "claim"]):
            return "claim"
        else:
            return "casual"
    return label


# New helper: analyze news claim for veracity
def analyze_news_claim(query: str, persona_prompt: str, memory: ConversationBufferWindowMemory, model_name: str):
    """Assess a news claim and return a structured verdict."""
    analysis_prompt = (
        "You are a fact‑checking assistant. Evaluate the following statement for truthfulness. "
        "Return the result EXACTLY following this format, substituting the bracketed parts with your analysis:\n\n"
        "Status: <Likely Fake / Likely True / Needs Verification>\n\n"
        "📌 Reason:\n<Clear explanation of why>\n\n"
        "🔗 Suggestion:\n<What the user should do next to verify>\n\n"
        "Do not fabricate sources; rely on general knowledge. If you are unsure, say 'Needs Verification' for Status.\n\n"
        f"Statement: '''{query}'''"
    )
    llm = build_chat_model(model_name)
    response = call_with_retry(llm, [SystemMessage(content=analysis_prompt), HumanMessage(content=query)])
    verdict_text = getattr(response, "content", str(response)).strip()
    return verdict_text


# Router that decides which response path to take
def route_and_respond(query: str, persona_prompt: str, memory: ConversationBufferWindowMemory, model_name: str, vectorstore_present: bool):
    """Route the query based on its type and return structured assistant text and optional sources."""
    intent = classify_input(query, model_name)
    
    if intent == "claim":
        verdict = analyze_news_claim(query, persona_prompt, memory, model_name)
        
        # Determine the color class based on the verbatim status match
        status_class = "status-verify"
        if "Likely Fake" in verdict:
            status_class = "status-fake"
        elif "Likely True" in verdict:
            status_class = "status-real"
            
        verdict_styled = verdict.replace("Status: Likely Fake", "Status: <span class='status-fake'>Likely Fake</span>")
        verdict_styled = verdict_styled.replace("Status: Likely True", "Status: <span class='status-real'>Likely True</span>")
        verdict_styled = verdict_styled.replace("Status: Needs Verification", "Status: <span class='status-verify'>Needs Verification</span>")
        
        search_results = get_google_search_results(query)
        
        assistant_text = f"**<span style='font-size: 1.1em;'>🧠 Input Type: Claim</span>**\n\n⚠️ **Fake News Analysis:**\n\n{verdict_styled}"
        
        if search_results:
            assistant_text += "\n\n---\n**Trusted Sources:**\n"
            for res in search_results:
                assistant_text += f"- [{res['title']}]({res['link']})\n"
        elif not os.getenv("GOOGLE_API_KEY"):
            assistant_text += "\n\n*(Note: Google Search verification is disabled. Add API keys to .env to enable.)*"
            
        sources = []
    elif intent == "question":
        if vectorstore_present:
            answer_text, sources = get_rag_response(query, persona_prompt, memory, model_name)
        else:
            answer_text = get_standard_response(query, persona_prompt, memory, model_name)
            sources = []
        assistant_text = f"**<span style='font-size: 1.1em;'>🧠 Input Type: Question</span>**\n\n🔍 **Answer:**\n\n{answer_text}"
    else: # casual/chat
        if vectorstore_present:
            answer_text, sources = get_rag_response(query, persona_prompt, memory, model_name)
        else:
            answer_text = get_standard_response(query, persona_prompt, memory, model_name)
            sources = []
        assistant_text = f"**<span style='font-size: 1.1em;'>🧠 Input Type: Chat</span>**\n\n💬 **Response:**\n\n{answer_text}"
        
    return assistant_text, sources


# Initialize state before any UI rendering
init_session_state()
sync_token_count()
st.markdown(build_app_css(st.session_state.selected_theme), unsafe_allow_html=True)

# Keep the legacy auto-refresh state key for compatibility, but hide/disable the UI.
if not SHOW_AUTO_RERUN_OPTION:
    st.session_state.auto_refresh_enabled = False

api_key = get_api_key()

if SHOW_AUTO_RERUN_OPTION and st.session_state.auto_refresh_enabled:
    components.html(
        f"""
        <script>
        setTimeout(function() {{
            window.parent.location.reload();
        }}, {AUTO_REFRESH_INTERVAL_MS});
        </script>
        """,
        height=0,
    )

refresh_query = None
refresh_memory_cutoff = None


# Sidebar layout in the requested order
with st.sidebar:
    st.markdown(SIDEBAR_LOGO, unsafe_allow_html=True)
    st.markdown('<hr style="border-color:var(--border);opacity:1">', unsafe_allow_html=True)

    st.markdown('<p class="section-label">Theme</p>', unsafe_allow_html=True)
    st.selectbox(
        "Theme",
        THEME_OPTIONS,
        key="selected_theme",
        label_visibility="collapsed",
    )

    st.markdown('<p class="section-label">AI Model</p>', unsafe_allow_html=True)
    st.markdown(
        '<p class="helper-text">Choose the AI style you want for this conversation.</p>',
        unsafe_allow_html=True,
    )
    selected_model_name = st.selectbox(
        "AI Model",
        list(MODEL_OPTIONS.keys()),
        index=list(MODEL_OPTIONS.keys()).index(st.session_state.selected_model_name),
        label_visibility="collapsed",
    )
    st.session_state.selected_model_name = selected_model_name
    selected_model = MODEL_OPTIONS[selected_model_name]

    st.markdown('<p class="section-label">Role</p>', unsafe_allow_html=True)
    st.markdown(
        '<p class="helper-text">Pick how MKP should respond and frame its answers.</p>',
        unsafe_allow_html=True,
    )
    selected_persona = st.selectbox(
        "Role",
        list(PERSONAS.keys()),
        index=list(PERSONAS.keys()).index(st.session_state.selected_persona),
        label_visibility="collapsed",
    )
    st.session_state.selected_persona = selected_persona

    st.markdown('<hr style="border-color:var(--border);opacity:1">', unsafe_allow_html=True)
    st.markdown('<p class="section-label">Upload Documents</p>', unsafe_allow_html=True)
    st.markdown(
        """
<div class="uploader-card">
  <span class="icon">&#128206;</span>
  <p>Drag and drop a PDF, TXT, or DOCX file here to ground answers in your own content.</p>
</div>
""",
        unsafe_allow_html=True,
    )
    uploaded_file = st.file_uploader(
        "Upload a document",
        type=["pdf", "txt", "docx"],
        label_visibility="collapsed",
        help="Supported formats: PDF, TXT, DOCX",
    )

    current_signature = None
    if uploaded_file is not None:
        current_signature = f"{uploaded_file.name}:{uploaded_file.size}"

    if uploaded_file is None:
        st.session_state.vectorstore = None
        st.session_state.uploaded_file_signature = None
        st.session_state.uploaded_file_name = None
    elif current_signature != st.session_state.uploaded_file_signature:
        if not api_key:
            st.warning("Add GROQ_API_KEY to your .env file to enable document-grounded chat.")
            st.session_state.vectorstore = None
        else:
            try:
                with st.spinner("Indexing knowledge base..."):
                    st.session_state.vectorstore = create_vectorstore(uploaded_file)
                st.session_state.uploaded_file_signature = current_signature
                st.session_state.uploaded_file_name = uploaded_file.name
            except groq.RateLimitError:
                st.session_state.vectorstore = None
                st.session_state.uploaded_file_signature = None
                st.session_state.uploaded_file_name = None
                show_rate_limit_warning(st)
            except Exception as exc:
                st.session_state.vectorstore = None
                st.session_state.uploaded_file_signature = None
                st.session_state.uploaded_file_name = None
                st.error(format_app_error(exc))

    if st.session_state.uploaded_file_name:
        st.success(f"\U0001f4c4 {st.session_state.uploaded_file_name}")

    st.markdown('<hr style="border-color:var(--border);opacity:1">', unsafe_allow_html=True)
    st.markdown('<p class="section-label">Session</p>', unsafe_allow_html=True)

    # Legacy token usage display kept behind a flag instead of being removed.
    if SHOW_TOKEN_USAGE:
        st.metric("Estimated Tokens", st.session_state.token_count)

    col1, col2 = st.columns(2)
    with col1:
        if st.button("Save Chat", use_container_width=True):
            if st.session_state.chat_history:
                try:
                    saved_path = save_conversation()
                    st.success(f"Saved to {saved_path}")
                except Exception as exc:
                    st.error(f"Could not save conversation: {exc}")
            else:
                st.warning("There is no conversation to save yet.")
    with col2:
        if st.button("New Chat", use_container_width=True):
            clear_chat_state()

    # Legacy rerun and auto-rerun controls are intentionally hidden, not deleted.
    if SHOW_LEGACY_RERUN_BUTTON or SHOW_AUTO_RERUN_OPTION:
        refresh_col, toggle_col = st.columns([1.05, 1.3])
        with refresh_col:
            if SHOW_LEGACY_RERUN_BUTTON and st.button("Refresh", use_container_width=True):
                st.rerun()
        with toggle_col:
            if SHOW_AUTO_RERUN_OPTION:
                auto_refresh_enabled = st.toggle(
                    "Auto Refresh",
                    value=st.session_state.auto_refresh_enabled,
                    help="Refresh the app automatically every 30 seconds.",
                )
                st.session_state.auto_refresh_enabled = auto_refresh_enabled
        if SHOW_AUTO_RERUN_OPTION:
            st.caption("Auto Refresh updates the app every 30 seconds when enabled.")

    last_user_index, last_user_message = get_last_user_message()
    if st.button(
        "Refresh",
        use_container_width=True,
        disabled=last_user_message is None,
        help="Retry the latest user message with the current model and role settings.",
    ):
        refresh_query, refresh_memory_cutoff = prepare_retry_query()

    st.markdown(
        '<p style="text-align:center;color:var(--muted);font-size:11px;'
        'margin-top:24px;">MKP Chatbot v2.0</p>',
        unsafe_allow_html=True,
    )


# Main header and app state banners
st.markdown(
    f"""
<div class="mkp-header">
  <span class="online-dot"></span>
  <div>
    <h1>{st.session_state.selected_persona} &middot; MKP Chatbot</h1>
    <p style="margin:0;font-size:13px;color:var(--muted);">
      Clean, modern chat experience powered by {selected_model_name}
    </p>
  </div>
</div>
""",
    unsafe_allow_html=True,
)

if not api_key:
    st.error("Missing GROQ_API_KEY. Add it to your .env file before using MKP Chatbot.")

if st.session_state.uploaded_file_name:
    st.success(f"Document loaded: {st.session_state.uploaded_file_name}")
else:
    st.info("No documents uploaded yet - chatting with general knowledge.")


# Render the stored conversation
for message in st.session_state.chat_history:
    render_chat_message(message)


# Handle new chat messages
typed_query = st.chat_input("Ask MKP anything...")
query = refresh_query if refresh_query is not None else typed_query
is_refresh = refresh_query is not None

if query:
    if not is_refresh and time.time() - st.session_state.last_request_time < 3:
        st.toast("\u23f3 Please wait a moment between messages.")
        st.stop()

    if is_refresh and refresh_memory_cutoff is not None:
        memory = build_memory_from_session(
            st.session_state.chat_history[:refresh_memory_cutoff]
        )
    else:
        memory = build_memory_from_session()

    if not is_refresh:
        user_message = {
            "role": "user",
            "content": query,
            "timestamp": current_timestamp(),
        }
        st.session_state.chat_history.append(user_message)
        # Keep only the last 10 messages to avoid large logs in memory
        if len(st.session_state.chat_history) > 10:
            st.session_state.chat_history = st.session_state.chat_history[-10:]
        sync_token_count()
        st.session_state.last_request_time = time.time()

        render_chat_message(user_message)

    if not api_key:
        with st.chat_message("assistant"):
            st.error("GROQ_API_KEY is missing. Add it to your `.env` file and restart Streamlit.")
        st.stop()

    persona_prompt = PERSONAS[st.session_state.selected_persona]
    assistant_timestamp = current_timestamp()

    left_col, right_col = st.columns([1.75, 1.05], gap="medium")
    with left_col:
        with st.chat_message("assistant", avatar="\U0001F916"):
            st.markdown(
                f"""
<div class="message-meta">
  <strong>MKP</strong>
  <span>{assistant_timestamp}</span>
</div>
""",
                unsafe_allow_html=True,
            )
            with st.spinner("Thinking..."):
                try:
                    # Route based on input intent and availability of a vectorstore
                    assistant_text, sources = route_and_respond(
                        query=query,
                        persona_prompt=persona_prompt,
                        memory=memory,
                        model_name=selected_model,
                        vectorstore_present=st.session_state.vectorstore is not None,
                    )

                    st.markdown(assistant_text, unsafe_allow_html=True)
                    rendered_text = assistant_text
                    render_sources(sources, st)
                except groq.RateLimitError:
                    show_rate_limit_warning()
                    st.stop()
                except Exception as exc:
                    assistant_text = format_app_error(exc)
                    sources = []
                    st.error(assistant_text)
                    rendered_text = assistant_text
    st.session_state.last_request_time = time.time()

    st.session_state.chat_history.append(
        {
            "role": "assistant",
            "content": rendered_text,
            "sources": sources,
            "timestamp": assistant_timestamp,
        }
    )
    # Keep only the last 10 messages to avoid large logs in memory
    if len(st.session_state.chat_history) > 10:
        st.session_state.chat_history = st.session_state.chat_history[-10:]
    sync_token_count()
