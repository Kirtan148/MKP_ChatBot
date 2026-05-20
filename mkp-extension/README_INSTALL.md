# Installing MKP Chatbot Extension

## Step 1 — Get your free Groq API key
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up free (no card needed)
3. Click "API Keys" → "Create API Key"
4. Copy the key starting with `gsk_...`

## Step 2 — Load the extension in Chrome
1. Open Chrome and go to: `chrome://extensions`
2. Enable **"Developer mode"** (top-right toggle)
3. Click **"Load unpacked"**
4. Select the `mkp-extension/` folder
5. The MKP icon will appear in your browser toolbar (you might need to pin it)

## Step 3 — First-time setup
1. Visit any website (e.g., [google.com](https://google.com))
2. Look for the **MKP circle button** at the bottom-right
3. Click it — a setup screen will ask for your Groq API key
4. Paste your key and click **"Save & Start"**
5. The chat is ready!

## How to use for MCQs
1. Go to any quiz or MCQ website
2. Select and **COPY** the question (Ctrl+C)
3. Click the **MKP button** (bottom-right)
4. The question auto-pastes into the chat
5. Click **"📋 Paste & Ask"** or press Enter
6. Get the answer instantly!

## MCQ Mode
Click the **"MCQ"** pill button in the chat header to activate MCQ mode. In this mode, MKP always clearly states the correct answer letter first, then explains why.

## Troubleshooting
- **Button not showing?** Refresh the page after installing.
- **API key error?** Make sure the key starts with `gsk_`.
- **Rate limit?** Wait 30 seconds — Groq's free tier allows 30 requests per minute.
