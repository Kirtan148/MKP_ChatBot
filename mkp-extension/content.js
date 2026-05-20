(function() {
  if (document.getElementById('mkp-launcher')) return;

  // 1. Create Floating Button
  const btn = document.createElement('div');
  btn.id = 'mkp-launcher';
  const img = document.createElement('img');
  img.src = chrome.runtime.getURL('icons/icon128.png');
  img.alt = 'MKP Logo';
  btn.appendChild(img);
  document.body.appendChild(btn);

  // 2. Create Iframe Widget
  const frame = document.createElement('iframe');
  frame.id = 'mkp-widget-frame';
  frame.src = chrome.runtime.getURL('widget.html');
  document.body.appendChild(frame);

  // 3. Draggable Logic
  let isDragging = false;
  let startX, startY, startRight, startBottom;
  let totalMove = 0;

  // Restore position
  chrome.storage.local.get(['mkpBtnBottom', 'mkpBtnRight'], (res) => {
    if (res.mkpBtnBottom !== undefined) btn.style.bottom = res.mkpBtnBottom + 'px';
    if (res.mkpBtnRight !== undefined) btn.style.right = res.mkpBtnRight + 'px';
    updateFramePosition();
  });

  function updateFramePosition() {
    const rect = btn.getBoundingClientRect();
    frame.style.right = (window.innerWidth - rect.right) + 'px';
    frame.style.bottom = (window.innerHeight - rect.top + 12) + 'px';
  }

  btn.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const style = window.getComputedStyle(btn);
    startRight = parseInt(style.right);
    startBottom = parseInt(style.bottom);
    totalMove = 0;
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = startX - e.clientX;
    const dy = startY - e.clientY;
    totalMove += Math.sqrt(dx*dx + dy*dy);
    
    const newRight = startRight + dx;
    const newBottom = startBottom + dy;
    
    btn.style.right = newRight + 'px';
    btn.style.bottom = newBottom + 'px';
    updateFramePosition();
    
    startX = e.clientX;
    startY = e.clientY;
    startRight = newRight;
    startBottom = newBottom;
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    chrome.storage.local.set({
      mkpBtnBottom: parseInt(btn.style.bottom),
      mkpBtnRight: parseInt(btn.style.right)
    });
  });

  // 4. Toggle Visibility
  function toggleWidget(force) {
    const isOpen = frame.classList.contains('mkp-open');
    const newState = force !== undefined ? force : !isOpen;
    
    if (newState) {
      frame.style.display = 'block';
      setTimeout(() => frame.classList.add('mkp-open'), 10);
      
      // Clipboard sharing
      navigator.clipboard.readText().then(text => {
        if (text && text.trim().length > 0) {
          frame.contentWindow.postMessage({ type: 'MKP_CLIPBOARD', text: text.trim() }, '*');
        }
      }).catch(() => {});
    } else {
      frame.classList.remove('mkp-open');
      setTimeout(() => {
        if (!frame.classList.contains('mkp-open')) frame.style.display = 'none';
      }, 250);
    }
  }

  btn.addEventListener('click', () => {
    if (totalMove < 5) {
      toggleWidget();
    }
  });

  // Listen for close message from iframe
  window.addEventListener('message', (e) => {
    if (e.data?.type === 'MKP_CLOSE') {
      toggleWidget(false);
    }
  });

})();
