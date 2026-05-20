# Smart Information Verification Assistant

## Overview
The **Smart Information Verification Assistant (MKP)** is an AI-powered tool designed to combat information overload and misinformation. It intelligently classifies user input, provides factual veracity scores for news claims, and integrates with the live web to fetch trusted evidence.

## Problem Statement
In the modern digital landscape, distinguishing between factual news, informal conversation, and informative questions is increasingly difficult. Users often lack the time or tools to verify claims instantly while browsing or chatting. This project provides a "Smart Layer" over conversation to automate verification and grounded answering.

## Features
- 🔍 **Intent Detection**: Automatically classifies input as a Question, News Claim, or Casual Chat.
- 📰 **Fake News Detection**: Analyzes claims and provides verdicts: *Likely Fake*, *Likely True*, or *Needs Verification*.
- 🌐 **Web Evidence**: Integrates with Google Custom Search to fetch the Top 3 trusted sources for any claim.
- 📚 **RAG (Retrieval-Augmented Generation)**: Ground answers in your own PDF, TXT, or DOCX documents.
- 🧩 **Chrome Extension**: A sleek, floating assistant that injects into any website for instant access.
- 🧼 **Memory Efficient**: Optimized 5-message context window to maintain relevance without bloat.

## Tech Stack
- **Backend**: Streamlit, LangChain, Python
- **AI Engine**: Groq (Llama-3.3-70b-versatile)
- **Vector DB**: FAISS (for RAG)
- **Search**: Google Custom Search JSON API
- **Extension**: Pure HTML, CSS, JavaScript (Manifest V3)

## How It Works
1. **Classification**: The input is first routed to an LLM-based classifier.
2. **Logic Branching**:
   - **Claims** trigger a veracity check and a Google Search.
   - **Questions** trigger a standard LLM response or a RAG-based lookup if a document is loaded.
   - **Casual** chat triggers a lightweight conversational response.
3. **Evidence**: Verdicts are presented with clickable links to trusted sources.
4. **Context**: The assistant remembers the last 5 messages to provide better continuity.

## Setup Instructions

### Prerequisites
- Python 3.9+
- Groq API Key
- Google Cloud API Key & Custom Search Engine ID (optional for search)

### Installation
1. Clone the repository.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Create a `.env` file and add your keys:
   ```env
   GROQ_API_KEY=your_key
   GOOGLE_API_KEY=your_key
   GOOGLE_CSE_ID=your_cse_id
   ```
4. Run the app:
   ```bash
   streamlit run app.py
   ```

## Deployment
This project is configured for **Render**. Simply connect your GitHub repository and Render will use the provided `Procfile` and `render.yaml` to deploy.

## Assumptions
- External verification requires valid Google Custom Search credentials.
- The assistant assumes internet connectivity for Groq API calls.
- Document grounding (RAG) expects readable text-based formats (PDF, TXT, DOCX).

## Live Demo
https://mkp-chatbot-ai.streamlit.app
