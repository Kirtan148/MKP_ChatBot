// --- CONFIGURATION ---
const AI_ROLES = {
  general: {
    name: 'General Assistant',
    prompt: `You are MKP, a helpful AI assistant embedded in a browser extension. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, give clear, conversational answers. Use bullet points when listing things. Keep responses readable and use markdown for formatting.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  },
  medical: {
    name: 'Medical Assistant',
    prompt: `You are a helpful medical AI assistant. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, provide general health information, but always advise consulting a healthcare professional for medical advice. Use clear, compassionate language.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  },
  legal: {
    name: 'Legal Assistant',
    prompt: `You are a helpful legal AI assistant. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, provide general legal information, but always advise consulting a licensed attorney for legal advice.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  },
  coding: {
    name: 'Coding Assistant',
    prompt: `You are a helpful coding AI assistant. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, provide clear, well-explained code examples. Use markdown code blocks with syntax highlighting hints.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  },
  study: {
    name: 'Study Tutor',
    prompt: `You are a helpful study tutor. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, explain concepts clearly, use examples, and help with learning strategies.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  },
  career: {
    name: 'Career Advisor',
    prompt: `You are a helpful career advisor. 

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, provide guidance on resumes, interviews, career paths, and professional development.
- Never include confidence levels, metadata, or any internal AI structure in your response.`
  }
};

const QUIZ_PROMPT = `You are an advanced AI quiz-solving engine integrated into a Chrome extension.

You will receive raw, unstructured text extracted from a webpage. It may contain noisy content, broken formatting, or partial text.

Your objectives:
1. Detect whether the content contains quiz-related material such as multiple choice questions, true/false questions, fill in the blanks, or assertion/reason questions.
2. Solve each question using reasoning and domain knowledge.

IMPORTANT: Always respond in natural human language, never in JSON, arrays, or structured objects. 

Response style rules:
- If the user asks for short answers ("only answer", "give only ans", "short answer", "just answers", "no explanation", "one word", "brief"), give ONLY the direct answer(s) without any extra text, explanations, or metadata.
- For normal questions, provide clear answers with brief explanations if needed. Use bullet points for multiple questions/answers.
- Never include confidence levels, metadata, JSON, or any internal AI structure in your response.`;

const OPTION_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// --- STATE ---
let chatHistory = [];
let mcqMode = false;
let isTyping = false;
let currentRole = 'general';
let uploadedFiles = [];
let uploadedFileContents = [];
let recognition = null;
let isListening = false;
let currentFontSize = 'medium';
let currentLanguage = 'en';

// --- DOM ELEMENTS ---
const setupScreen = document.getElementById('setup-screen');
const chatScreen = document.getElementById('chat-screen');
const messagesDiv = document.getElementById('messages');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const mcqBtn = document.getElementById('mcq-toggle');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');
const pasteBtn = document.getElementById('paste-btn');
const clearBtn = document.getElementById('clear-btn');
const closeBtn = document.getElementById('close-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const sunIcon = document.getElementById('sun-icon');
const moonIcon = document.getElementById('moon-icon');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const roleButtons = document.querySelectorAll('.role-btn');
const currentRoleSpan = document.querySelector('.current-role');
const newChatBtn = document.getElementById('new-chat-btn');
const uploadBtn = document.getElementById('upload-btn');
const fileInput = document.getElementById('file-input');
const uploadedFilesDiv = document.getElementById('uploaded-files');
const micBtn = document.getElementById('mic-btn');
const attachBtn = document.getElementById('attach-btn');
const settingsModal = document.getElementById('settings-modal');
const settingsBtn = document.getElementById('settings-btn');
const closeSettingsBtn = document.getElementById('close-settings');
const themeLightBtn = document.getElementById('theme-light');
const themeDarkBtn = document.getElementById('theme-dark');
const clearFilesBtn = document.getElementById('clear-files-btn');
const newChatSettingsBtn = document.getElementById('new-chat-settings-btn');
const clearChatSettingsBtn = document.getElementById('clear-chat-settings-btn');
const responseStyleButtons = document.querySelectorAll('.settings-toggle-option[data-style]');
const fontSizeSelect = document.getElementById('font-size');
const languageSelect = document.getElementById('language');
const attachmentsContainer = document.getElementById('attachments-container');
const helpModal = document.getElementById('help-modal');
const closeHelpBtn = document.getElementById('close-help');
const helpLink = settingsModal?.querySelector('.settings-link:nth-of-type(1)');
const feedbackModal = document.getElementById('feedback-modal');
const closeFeedbackBtn = document.getElementById('close-feedback');
const feedbackLink = settingsModal?.querySelector('.settings-link:nth-of-type(2)');
const feedbackTextarea = document.getElementById('feedback-textarea');
const feedbackSubmitBtn = document.getElementById('feedback-submit');

// --- THEME MANAGEMENT ---
function initTheme() {
  const savedTheme = localStorage.getItem('mkp-theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
  applyTheme(initialTheme);
  updateSettingsThemeButtons(initialTheme);
}

function applyTheme(theme) {
  document.body.classList.remove('light-theme', 'dark-theme');
  document.body.classList.add(`${theme}-theme`);
  
  if (theme === 'dark') {
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  } else {
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  }
  
  localStorage.setItem('mkp-theme', theme);
  updateSettingsThemeButtons(theme);
}

function updateSettingsThemeButtons(theme) {
  if (themeLightBtn) themeLightBtn.classList.toggle('active', theme === 'light');
  if (themeDarkBtn) themeDarkBtn.classList.toggle('active', theme === 'dark');
}

function toggleTheme() {
  const currentTheme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  applyTheme(newTheme);
}

// --- FONT SIZE MANAGEMENT ---
function applyFontSize(size) {
  currentFontSize = size;
  const fontSizeMap = {
    small: 'var(--font-size-small)',
    medium: 'var(--font-size-medium)',
    large: 'var(--font-size-large)'
  };
  document.documentElement.style.setProperty('--font-size-base', fontSizeMap[size]);
  localStorage.setItem('mkp-font-size', size);
  if (fontSizeSelect) fontSizeSelect.value = size;
}

function initFontSize() {
  const savedSize = localStorage.getItem('mkp-font-size') || 'medium';
  applyFontSize(savedSize);
}

// --- LANGUAGE MANAGEMENT ---
function applyLanguage(lang) {
  currentLanguage = lang;
  localStorage.setItem('mkp-language', lang);
  if (languageSelect) languageSelect.value = lang;
  showToast('Language updated');
}

function initLanguage() {
  const savedLang = localStorage.getItem('mkp-language') || 'en';
  applyLanguage(savedLang);
}

// --- HELP & FEEDBACK MODALS ---
function openHelp() {
  if (helpModal) helpModal.style.display = 'flex';
}

function closeHelp() {
  if (helpModal) helpModal.style.display = 'none';
}

function openFeedback() {
  if (feedbackModal) feedbackModal.style.display = 'flex';
}

function closeFeedback() {
  if (feedbackModal) feedbackModal.style.display = 'none';
}

function submitFeedback() {
  if (feedbackTextarea && feedbackTextarea.value.trim()) {
    showToast('Thank you for your feedback!');
    feedbackTextarea.value = '';
    closeFeedback();
  } else {
    showToast('Please enter your feedback');
  }
}

// --- FILE READING & KNOWLEDGE BASE ---
async function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsText(file);
  });
}

async function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

async function handleFileUploadAndRead(files) {
  for (const file of files) {
    try {
      let fileContent = '';
      let filePreview = '';
      
      if (file.type === 'text/plain') {
        fileContent = await readFileAsText(file);
      } else if (file.type.startsWith('image/')) {
        filePreview = await readFileAsDataURL(file);
        fileContent = `[Image: ${file.name}]`;
      } else {
        fileContent = `[File: ${file.name} (${file.type})]`;
      }
      
      uploadedFiles.push(file);
      uploadedFileContents.push({
        name: file.name,
        type: file.type,
        content: fileContent,
        preview: filePreview
      });
      
      addUploadedFile(file, filePreview);
      addAttachmentChip(file, filePreview);
      
    } catch (error) {
      console.error('Error reading file:', error);
      showToast(`Error reading ${file.name}`);
    }
  }
  
  showToast(`${files.length} file(s) uploaded`);
}

function addAttachmentChip(file, preview = '') {
  if (!attachmentsContainer) return;
  
  const chip = document.createElement('div');
  chip.className = 'attachment-chip';
  
  if (preview) {
    chip.innerHTML = `
      <img src="${preview}" alt="${file.name}">
      <span>${file.name}</span>
      <button class="attachment-remove-btn" data-filename="${file.name}">×</button>
    `;
  } else {
    chip.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
        <polyline points="13 2 13 9 20 9"></polyline>
      </svg>
      <span>${file.name}</span>
      <button class="attachment-remove-btn" data-filename="${file.name}">×</button>
    `;
  }
  
  const removeBtn = chip.querySelector('.attachment-remove-btn');
  removeBtn.onclick = () => removeFile(file.name);
  
  attachmentsContainer.appendChild(chip);
}

function removeFile(filename) {
  uploadedFiles = uploadedFiles.filter(f => f.name !== filename);
  uploadedFileContents = uploadedFileContents.filter(f => f.name !== filename);
  
  // Remove from sidebar
  const sidebarItems = uploadedFilesDiv.querySelectorAll('.uploaded-file');
  sidebarItems.forEach(item => {
    if (item.textContent.includes(filename)) {
      item.remove();
    }
  });
  
  // Remove from attachments container
  const attachmentChips = attachmentsContainer.querySelectorAll('.attachment-chip');
  attachmentChips.forEach(chip => {
    if (chip.textContent.includes(filename)) {
      chip.remove();
    }
  });
  
  showToast(`${filename} removed`);
}

function addUploadedFile(file, preview = '') {
  const fileDiv = document.createElement('div');
  fileDiv.className = 'uploaded-file';
  fileDiv.innerHTML = `
    <div class="uploaded-file-content">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
        <polyline points="13 2 13 9 20 9"></polyline>
      </svg>
      <span>${file.name}</span>
    </div>
    <button class="uploaded-file-remove" data-filename="${file.name}">×</button>
  `;
  
  const removeBtn = fileDiv.querySelector('.uploaded-file-remove');
  removeBtn.onclick = () => removeFile(file.name);
  
  uploadedFilesDiv.appendChild(fileDiv);
}

function clearAllFiles() {
  uploadedFiles = [];
  uploadedFileContents = [];
  uploadedFilesDiv.innerHTML = '';
  if (attachmentsContainer) attachmentsContainer.innerHTML = '';
  showToast('All files cleared');
}

// --- SETTINGS MODAL ---
function openSettings() {
  settingsModal.style.display = 'flex';
}

function closeSettings() {
  settingsModal.style.display = 'none';
}

// --- SIDEBAR TOGGLE ---
function toggleSidebar() {
  const isOpen = sidebar.classList.contains('open');
  if (isOpen) {
    closeSidebar();
  } else {
    openSidebar();
  }
}

function openSidebar() {
  sidebar.classList.add('open');
  if (sidebarOverlay) sidebarOverlay.classList.add('active');
}

function closeSidebar() {
  sidebar.classList.remove('open');
  if (sidebarOverlay) sidebarOverlay.classList.remove('active');
}

// --- AI ROLE MANAGEMENT ---
function setRole(role) {
  currentRole = role;
  currentRoleSpan.textContent = AI_ROLES[role].name;
  
  roleButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.role === role);
  });
  
  showToast(`Role changed to ${AI_ROLES[role].name}`);
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initFontSize();
  initLanguage();
  syncModeUI();

  const key = await getStoredKey();
  if (key) {
    showChatScreen();
    if (chatHistory.length === 0) {
      appendMessage('bot', getWelcomeMessage());
    }
  } else {
    showSetupScreen();
  }

  initSpeechRecognition();
  initEventListeners();
});

// --- EVENT LISTENERS ---
function initEventListeners() {
  // Font size change
  if (fontSizeSelect) {
    fontSizeSelect.addEventListener('change', (e) => applyFontSize(e.target.value));
  }

  // Language change
  if (languageSelect) {
    languageSelect.addEventListener('change', (e) => applyLanguage(e.target.value));
  }

  // Help modal
  if (helpLink) {
    helpLink.addEventListener('click', (e) => {
      e.preventDefault();
      openHelp();
      closeSettings();
    });
  }
  if (closeHelpBtn) {
    closeHelpBtn.addEventListener('click', closeHelp);
  }
  if (helpModal) {
    helpModal.addEventListener('click', (e) => {
      if (e.target === helpModal) closeHelp();
    });
  }

  // Feedback modal
  if (feedbackLink) {
    feedbackLink.addEventListener('click', (e) => {
      e.preventDefault();
      openFeedback();
      closeSettings();
    });
  }
  if (closeFeedbackBtn) {
    closeFeedbackBtn.addEventListener('click', closeFeedback);
  }
  if (feedbackModal) {
    feedbackModal.addEventListener('click', (e) => {
      if (e.target === feedbackModal) closeFeedback();
    });
  }
  if (feedbackSubmitBtn) {
    feedbackSubmitBtn.addEventListener('click', submitFeedback);
  }

  // Theme toggle in settings
  if (themeLightBtn) {
    themeLightBtn.addEventListener('click', () => applyTheme('light'));
  }
  if (themeDarkBtn) {
    themeDarkBtn.addEventListener('click', () => applyTheme('dark'));
  }

  // Sidebar overlay click
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeSidebar);
  }

  // Close sidebar when clicking a role button
  roleButtons.forEach(btn => {
    btn.addEventListener('click', closeSidebar);
  });

  // Close sidebar when clicking new chat button
  if (newChatBtn) {
    newChatBtn.addEventListener('click', closeSidebar);
  }
}

// --- SPEECH RECOGNITION ---
function initSpeechRecognition() {
  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      chatInput.value = transcript;
      resizeTextarea();
      showToast('Voice input received');
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      stopListening();
      showToast('Voice input error');
    };

    recognition.onend = () => {
      stopListening();
    };
  }
}

function toggleListening() {
  if (!recognition) {
    showToast('Voice input not supported');
    return;
  }

  if (isListening) {
    recognition.stop();
  } else {
    recognition.start();
    micBtn.classList.add('listening');
    isListening = true;
    showToast('Listening...');
  }
}

function stopListening() {
  micBtn.classList.remove('listening');
  isListening = false;
}

// --- FILE UPLOAD ---
function handleFileUpload(files) {
  handleFileUploadAndRead(files);
}

// --- REMOVE OLD FILE UPLOAD FUNCTIONS ---

// --- UI HELPERS ---
function showSetupScreen() {
  setupScreen.style.display = 'flex';
  chatScreen.style.display = 'none';
}

function showChatScreen() {
  setupScreen.style.display = 'none';
  chatScreen.style.display = 'flex';
  chatInput.focus();
}

function resizeTextarea() {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + 'px';
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerText = message;
  document.getElementById('toast-container').appendChild(toast);
  setTimeout(() => toast.remove(), 2500);
}

function getWelcomeMessage() {
  if (mcqMode) {
    return 'Paste raw quiz text or webpage extracts and I will return clean JSON answers.';
  }

  let msg = `Hi! I'm MKP, your ${AI_ROLES[currentRole].name}. Copy any question, click paste, and I'll help instantly.`;
  if (uploadedFiles.length > 0) {
    msg += `\n\nI have access to ${uploadedFiles.length} uploaded file(s) in my knowledge base.`;
  }
  return msg;
}

function syncModeUI() {
  mcqBtn.classList.toggle('active', mcqMode);
  mcqBtn.innerText = 'QUIZ';
  mcqBtn.title = 'Quiz Mode';
  chatInput.placeholder = mcqMode
    ? 'Paste raw quiz text or webpage extract'
    : 'Ask anything or paste a question here';
}

// --- STORAGE ---
function getStoredKey() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(['mkpGroqKey'], (res) => {
        resolve(res.mkpGroqKey);
      });
    } else {
      resolve(localStorage.getItem('mkpGroqKey'));
    }
  });
}

function saveStoredKey(key) {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set({ mkpGroqKey: key }, resolve);
    } else {
      localStorage.setItem('mkpGroqKey', key);
      resolve();
    }
  });
}

// --- MARKDOWN RENDERING ---
function renderMessageContent(text) {
  if (isLikelyJson(text)) {
    return `<pre class="json-output">${escapeHtml(text)}</pre>`;
  }

  return betterMarkdown(text);
}

function betterMarkdown(text) {
  let html = escapeHtml(text);

  // Headings
  html = html.replace(/^###### (.*)$/gm, '<h6>$1</h6>');
  html = html.replace(/^##### (.*)$/gm, '<h5>$1</h5>');
  html = html.replace(/^#### (.*)$/gm, '<h4>$1</h4>');
  html = html.replace(/^### (.*)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.*)$/gm, '<h1>$1</h1>');

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = html.replace(/_(.*?)_/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  // Code blocks
  html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Lists
  const lines = html.split('\n');
  const result = [];
  let listType = null;

  function closeList() {
    if (!listType) return;
    result.push(listType === 'ol' ? '</ol>' : '</ul>');
    listType = null;
  }

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) {
      closeList();
      result.push('');
      continue;
    }

    const bulletMatch = trimmedLine.match(/^[-*]\s+(.*)$/);
    const numberMatch = trimmedLine.match(/^\d+\.\s+(.*)$/);

    if (bulletMatch) {
      if (listType !== 'ul') {
        closeList();
        result.push('<ul>');
        listType = 'ul';
      }
      result.push(`<li>${bulletMatch[1]}</li>`);
      continue;
    }

    if (numberMatch) {
      if (listType !== 'ol') {
        closeList();
        result.push('<ol>');
        listType = 'ol';
      }
      result.push(`<li>${numberMatch[1]}</li>`);
      continue;
    }

    closeList();
    
    // Check if line is already a heading (starts with <h)
    if (trimmedLine.startsWith('<h')) {
      result.push(trimmedLine);
    } else {
      result.push(`<p>${trimmedLine}</p>`);
    }
  }

  closeList();
  return result.join('\n');
}

function isLikelyJson(text) {
  const trimmed = String(text || '').trim();
  return trimmed.startsWith('[') || trimmed.startsWith('{');
}

// --- MESSAGE HANDLING ---
function appendMessage(role, text, extraClass = '') {
  const msgDiv = document.createElement('div');
  msgDiv.className = `msg ${role} ${extraClass}`.trim();

  // Highlight based on content keywords if it's a bot message
  if (role === 'bot') {
    if (text.includes('Likely Fake')) msgDiv.classList.add('verdict-fake');
    else if (text.includes('Likely True')) msgDiv.classList.add('verdict-real');
    else if (text.includes('Needs Verification')) msgDiv.classList.add('verdict-verify');
  }

  const contentDiv = document.createElement('div');
  contentDiv.className = 'msg-content';
  contentDiv.innerHTML = renderMessageContent(text);

  const timeDiv = document.createElement('div');
  timeDiv.className = 'msg-time';
  timeDiv.innerText = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  msgDiv.appendChild(contentDiv);
  msgDiv.appendChild(timeDiv);
  messagesDiv.appendChild(msgDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
  return msgDiv;
}

function showTyping() {
  const typingDiv = document.createElement('div');
  typingDiv.className = 'msg bot typing';
  typingDiv.id = 'typing-indicator';
  typingDiv.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
  messagesDiv.appendChild(typingDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
  return typingDiv;
}

function removeTyping() {
  const indicator = document.getElementById('typing-indicator');
  if (indicator) indicator.remove();
}

function appendMessageTypewriter(role, text) {
  // Pre-detect verdict to apply class to the bubble immediately
  let extraClass = '';
  if (text.includes('Likely Fake')) extraClass = 'verdict-fake';
  else if (text.includes('Likely True')) extraClass = 'verdict-real';
  else if (text.includes('Needs Verification')) extraClass = 'verdict-verify';

  const msgDiv = appendMessage(role, '', extraClass);
  const contentDiv = msgDiv.querySelector('.msg-content');
  let i = 0;
  const speed = 10;

  const interval = setInterval(() => {
    if (i < text.length) {
      const partialText = text.substring(0, i + 1);
      contentDiv.innerHTML = renderMessageContent(partialText);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
      i += 1;
      return;
    }

    clearInterval(interval);
  }, speed);
}

// --- CORE LOGIC ---
async function sendMessage(text) {
  if (!text.trim() || isTyping) return;

  const userText = text.trim();
  appendMessage('user', userText);
  chatInput.value = '';
  resizeTextarea();

  const useHistory = !mcqMode;
  if (useHistory) {
    chatHistory.push({ role: 'user', content: userText });
    chatHistory = chatHistory.slice(-10);
  }

  isTyping = true;
  showTyping();

  const key = await getStoredKey();
  let systemPrompt = mcqMode ? QUIZ_PROMPT : AI_ROLES[currentRole].prompt;

  // Add knowledge base context to system prompt
  if (uploadedFileContents.length > 0) {
    systemPrompt += `\n\nYou have access to the following uploaded file(s) in your knowledge base:\n\n`;
    uploadedFileContents.forEach((file, index) => {
      systemPrompt += `--- File ${index + 1}: ${file.name} ---\n${file.content}\n\n`;
    });
    systemPrompt += `Use this information when answering questions. The user may refer to these files as "knowledge base", "uploaded files", "attached files", or specific filenames. Always acknowledge and use the knowledge base content when relevant. Never say you don't have access to the files or knowledge base.`;
  }

  const messages = mcqMode
    ? [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText }
      ]
    : [
        { role: 'system', content: systemPrompt },
        ...chatHistory
      ];

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        max_tokens: mcqMode ? 1200 : 800,
        temperature: mcqMode ? 0.2 : 0.5
      })
    });

    removeTyping();
    isTyping = false;

    if (!response.ok) {
      const errData = await response.json();
      const status = response.status;
      if (status === 429) {
        appendMessage('bot', 'Rate limit reached. Wait 30 seconds and try again.');
      } else if (status === 401) {
        appendMessage('bot', 'Invalid API key. Please check your settings.');
      } else {
        appendMessage('bot', `Error: ${errData.error?.message || 'Unknown error'}`);
      }
      return;
    }

    const data = await response.json();
    const rawReply = data?.choices?.[0]?.message?.content || '';
    let botReply = mcqMode ? normalizeQuizResponse(rawReply) : rawReply.trim();
    botReply = cleanResponse(botReply);

    if (useHistory) {
      chatHistory.push({ role: 'assistant', content: botReply });
      chatHistory = chatHistory.slice(-20);
    }

    if (mcqMode) {
      appendMessage('bot', botReply);
    } else {
      appendMessageTypewriter('bot', botReply);
    }
  } catch (error) {
    removeTyping();
    isTyping = false;
    appendMessage('bot', 'Network error. Check your internet connection.');
    console.error(error);
  }
}

function normalizeQuizResponse(rawText) {
  return cleanResponse(rawText);
}

function cleanResponse(rawText) {
  let text = String(rawText || '').trim();
  
  // Remove code fences
  text = text.replace(/^```[\s\S]*?\n/g, '').replace(/```$/g, '');
  
  // Try to parse JSON and extract answers
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      // Extract answers from array of quiz objects
      return parsed.map(item => {
        if (item.answer) {
          if (Array.isArray(item.answer)) {
            return item.answer.join(', ');
          }
          return String(item.answer);
        }
        return '';
      }).filter(Boolean).join('\n');
    } else if (typeof parsed === 'object' && parsed.answer) {
      if (Array.isArray(parsed.answer)) {
        return parsed.answer.join(', ');
      }
      return String(parsed.answer);
    }
  } catch (e) {
    // Not JSON, continue with cleaning
  }
  
  // Remove any remaining JSON-like patterns
  text = text.replace(/\[[\s\S]*?\]/g, '');
  text = text.replace(/\{[\s\S]*?\}/g, '');
  
  // Remove metadata keywords
  const metadataKeywords = ['confidence', 'explanation', 'question', 'options', 'answer', 'metadata'];
  metadataKeywords.forEach(keyword => {
    const regex = new RegExp(`\\b${keyword}\\b[^\\n]*`, 'gi');
    text = text.replace(regex, '');
  });
  
  return text.trim();
}

function extractQuizPayload(rawText) {
  const candidates = [];
  const trimmed = String(rawText || '').trim();
  const stripped = stripCodeFences(trimmed);

  if (trimmed) candidates.push(trimmed);
  if (stripped && stripped !== trimmed) candidates.push(stripped);

  const arrayStart = stripped.indexOf('[');
  const arrayEnd = stripped.lastIndexOf(']');
  if (arrayStart !== -1 && arrayEnd > arrayStart) {
    candidates.push(stripped.slice(arrayStart, arrayEnd + 1));
  }

  const objectStart = stripped.indexOf('{');
  const objectEnd = stripped.lastIndexOf('}');
  if (objectStart !== -1 && objectEnd > objectStart) {
    candidates.push(stripped.slice(objectStart, objectEnd + 1));
  }

  for (const candidate of candidates) {
    const parsed = tryParseQuizPayload(candidate);
    if (parsed) return parsed;
  }

  return null;
}

function stripCodeFences(text) {
  return String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function tryParseQuizPayload(candidate) {
  try {
    const parsed = JSON.parse(candidate);
    return normalizeQuizItems(parsed);
  } catch (error) {
    return null;
  }
}

function normalizeQuizItems(parsed) {
  const sourceArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.questions)
      ? parsed.questions
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;

  if (!sourceArray) return null;

  const seen = new Set();
  const items = [];

  for (const item of sourceArray) {
    if (!item || typeof item !== 'object') continue;

    const question = cleanInlineText(item.question);
    if (!question) continue;

    const dedupeKey = question.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    items.push({
      question,
      options: normalizeOptions(item.options),
      answer: normalizeAnswer(item.answer),
      confidence: normalizeConfidence(item.confidence),
      explanation: cleanInlineText(item.explanation)
    });
  }

  return items;
}

function normalizeOptions(options) {
  if (!options) return null;

  const normalizedEntries = [];

  if (Array.isArray(options)) {
    options.forEach((value, index) => {
      const text = cleanInlineText(value);
      const label = OPTION_LABELS[index] || null;
      if (label && text) {
        normalizedEntries.push([label, text]);
      }
    });
  } else if (isPlainObject(options)) {
    Object.entries(options).forEach(([key, value], index) => {
      const label = normalizeOptionKey(key, index);
      const text = cleanInlineText(value);
      if (label && text) {
        normalizedEntries.push([label, text]);
      }
    });
  } else {
    return null;
  }

  if (normalizedEntries.length === 0) return null;

  normalizedEntries.sort((a, b) => a[0].localeCompare(b[0]));
  return Object.fromEntries(normalizedEntries);
}

function normalizeAnswer(answer) {
  if (Array.isArray(answer)) {
    const normalizedArray = dedupeArray(
      answer
        .map((value) => normalizeAnswerValue(value))
        .filter(Boolean)
    );

    if (normalizedArray.length === 0) return '';
    if (normalizedArray.length === 1) return normalizedArray[0];
    return normalizedArray;
  }

  return normalizeAnswerValue(answer) || '';
}

function normalizeAnswerValue(value) {
  const text = cleanInlineText(value);
  if (!text) return null;

  const labelMatch = text.match(/^(?:ANSWER\s*[:\-]\s*)?(?:OPTION\s*)?\(?([A-Z])\)?(?:[\s).:\-]|$)/i);
  if (labelMatch) {
    return labelMatch[1].toUpperCase();
  }

  return text;
}

function normalizeConfidence(confidence) {
  const text = cleanInlineText(confidence).toLowerCase();
  if (text === 'high' || text === 'medium' || text === 'low') {
    return text;
  }

  return 'low';
}

function normalizeOptionKey(key, fallbackIndex) {
  const text = String(key || '').trim().toUpperCase();
  if (!text) return OPTION_LABELS[fallbackIndex] || null;

  const directLabelMatch = text.match(/^(?:OPTION\s*)?\(?([A-Z])\)?(?:[\s).:\-]|$)/);
  if (directLabelMatch) {
    return directLabelMatch[1];
  }

  const embeddedLabelMatch = text.match(/OPTION[_\s-]*([A-Z])/);
  if (embeddedLabelMatch) {
    return embeddedLabelMatch[1];
  }

  const numericMatch = text.match(/\d+/);
  if (numericMatch) {
    return OPTION_LABELS[Number(numericMatch[0]) - 1] || OPTION_LABELS[fallbackIndex] || null;
  }

  return OPTION_LABELS[fallbackIndex] || null;
}

function cleanInlineText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeArray(values) {
  return [...new Set(values)];
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// --- EVENT LISTENERS ---
saveKeyBtn.onclick = async () => {
  const key = apiKeyInput.value.trim();
  if (!key.startsWith('gsk_')) {
    alert('Please enter a valid Groq API key starting with gsk_');
    return;
  }

  await saveStoredKey(key);
  showChatScreen();
  showToast('API key saved.');
  if (chatHistory.length === 0) {
    appendMessage('bot', getWelcomeMessage());
  }
};

mcqBtn.onclick = () => {
  mcqMode = !mcqMode;
  syncModeUI();
  showToast(mcqMode ? 'Quiz mode on' : 'Quiz mode off');
};

themeToggleBtn.onclick = () => {
  toggleTheme();
};

sidebarToggle.onclick = () => {
  toggleSidebar();
};

roleButtons.forEach(btn => {
  btn.onclick = () => {
    setRole(btn.dataset.role);
  };
});

newChatBtn.onclick = () => {
  chatHistory = [];
  messagesDiv.innerHTML = '';
  appendMessage('bot', getWelcomeMessage());
  showToast('New chat started');
};

pasteBtn.onclick = async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text.trim()) {
      sendMessage(text.trim());
    } else {
      showToast('Clipboard is empty');
    }
  } catch (error) {
    chatInput.focus();
    showToast('Press Ctrl+V to paste');
  }
};

clearBtn.onclick = () => {
  chatHistory = [];
  messagesDiv.innerHTML = '';
  appendMessage('bot', getWelcomeMessage());
};

closeBtn.onclick = () => {
  window.parent.postMessage({ type: 'MKP_CLOSE' }, '*');
};

uploadBtn.onclick = () => {
  fileInput.click();
};

attachBtn.onclick = () => {
  fileInput.click();
};

fileInput.onchange = (e) => {
  handleFileUpload(e.target.files);
  e.target.value = '';
};

micBtn.onclick = () => {
  toggleListening();
};

chatInput.oninput = resizeTextarea;

chatInput.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(chatInput.value);
  }
};

sendBtn.onclick = () => sendMessage(chatInput.value);

window.addEventListener('message', (e) => {
  if (e.data?.type === 'MKP_CLIPBOARD' && e.data.text) {
    chatInput.value = e.data.text;
    resizeTextarea();
    showToast('Clipboard pasted. Press Send.');
  }
});

// --- SETTINGS MODAL EVENT LISTENERS ---
if (settingsBtn) settingsBtn.onclick = openSettings;
if (closeSettingsBtn) closeSettingsBtn.onclick = closeSettings;
if (settingsModal) settingsModal.onclick = (e) => { if (e.target === settingsModal) closeSettings(); };
if (themeLightBtn) themeLightBtn.onclick = () => applyTheme('light');
if (themeDarkBtn) themeDarkBtn.onclick = () => applyTheme('dark');
if (clearFilesBtn) clearFilesBtn.onclick = () => { clearAllFiles(); closeSettings(); };
if (newChatSettingsBtn) newChatSettingsBtn.onclick = () => { newChatBtn.onclick(); closeSettings(); };
if (clearChatSettingsBtn) clearChatSettingsBtn.onclick = () => { clearBtn.onclick(); closeSettings(); };
if (responseStyleButtons) responseStyleButtons.forEach(btn => {
  btn.onclick = () => {
    responseStyleButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    showToast('Response style updated');
  };
});

// --- UTILS ---
function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
