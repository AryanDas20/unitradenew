/* Floating UniTrade Q&A assistant with account-scoped cloud conversation history. */
(() => {
  'use strict';
  const launch = document.createElement('button');
  launch.className = 'a37-launcher';
  launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.setAttribute('aria-expanded', 'false');
  launch.innerHTML = '<span class="a37-launcher-mark" aria-hidden="true">✦</span><span>UniTrade AI</span>';

  const panel = document.createElement('section');
  panel.className = 'a37-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'UniTrade AI assistant');
  panel.innerHTML = `
    <header class="a37-head">
      <div class="a37-avatar" aria-hidden="true">U✦</div>
      <div class="a37-head-copy"><strong>UniTrade AI Assistant</strong><small>Campus marketplace guide · Agent37 Cloud</small></div>
      <div class="a37-head-actions">
        <button type="button" class="a37-head-button" data-a37-new>New</button>
        <button type="button" class="a37-head-button" data-a37-history aria-expanded="false">History</button>
        <button class="a37-close" type="button" aria-label="Close assistant">×</button>
      </div>
    </header>
    <section class="a37-history" hidden aria-label="Saved AI conversations">
      <div class="a37-history-head"><b>Recent conversations</b><button type="button" data-a37-clear>Clear history</button></div>
      <div class="a37-history-list" role="list"></div>
      <p class="a37-history-note">Saved to your UniTrade account when signed in. Guest conversations are not saved to a UniTrade account.</p>
    </section>
    <div class="a37-messages" role="log" aria-live="polite" aria-relevant="additions text">
      <div class="a37-msg assistant">Hi! I can help you navigate UniTrade, compare buying vs. renting, write a listing, understand safety tips, or explore campus exchange features. What would you like to do?</div>
    </div>
    <div class="a37-quick">
      <button type="button" data-prompt="How do I create a good listing?">Create a listing</button>
      <button type="button" data-prompt="How can I safely rent or borrow an item?">Rent safely</button>
      <button type="button" data-prompt="Explain UniTrade's main features.">Explore features</button>
    </div>
    <form class="a37-compose">
      <textarea class="a37-input" rows="1" maxlength="2000" aria-label="Message UniTrade AI" placeholder="Ask about campus trading…"></textarea>
      <button class="a37-send" type="submit" aria-label="Send message">↑</button>
    </form>
    <div class="a37-footnote">AI responses can be wrong. Verify listings, prices, identity, and handover details. Never share passwords or payment codes.</div>
  `;
  document.body.append(launch, panel);

  const $ = selector => panel.querySelector(selector);
  const messages = $('.a37-messages');
  const form = $('.a37-compose');
  const input = $('.a37-input');
  const send = $('.a37-send');
  const historyPanel = $('.a37-history');
  const historyList = $('.a37-history-list');
  const historyButton = $('[data-a37-history]');
  const storageKey = 'unitrade-agent37-guest-session-v2';
  let sessionId = '';
  let conversationId = '';
  let activeUser = window.unitradeAuth?.currentUser || null;
  let busy = false;

  try { if (!activeUser) sessionId = localStorage.getItem(storageKey) || ''; } catch (_) {}

  function setOpen(open) {
    panel.hidden = !open;
    launch.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }
  function setHistoryOpen(open) {
    historyPanel.hidden = !open;
    historyButton.setAttribute('aria-expanded', String(open));
    if (open) loadHistory();
  }
  function addMessage(text, who) {
    const node = document.createElement('div');
    node.className = `a37-msg ${who}`;
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
    return node;
  }
  function resetThread() {
    conversationId = '';
    sessionId = '';
    try { if (!activeUser) localStorage.removeItem(storageKey); } catch (_) {}
    messages.replaceChildren();
    addMessage('New conversation started. What would you like to know about UniTrade?', 'assistant');
    setHistoryOpen(false);
    input.focus();
  }
  function prettyTime(value) {
    const date = value?.toDate ? value.toDate() : (value instanceof Date ? value : null);
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : 'Recent';
  }
  async function loadHistory() {
    if (!activeUser || !window.UniversalExperience?.AIConversationService) {
      historyList.innerHTML = '<p class="a37-history-empty">Sign in to save AI conversations to your account. Guest conversations are not saved to an account.</p>';
      return;
    }
    historyList.innerHTML = '<p class="a37-history-empty">Loading conversations…</p>';
    try {
      const rows = await window.UniversalExperience.AIConversationService.list(30);
      if (!rows.length) {
        historyList.innerHTML = '<p class="a37-history-empty">No saved conversations yet.</p>';
        return;
      }
      historyList.innerHTML = rows.map(row => `<div class="a37-history-row" role="listitem"><button type="button" class="a37-history-open ${row.id === conversationId ? 'active' : ''}" data-a37-open="${escapeAttr(row.id)}"><b>${escapeText(row.title || 'New conversation')}</b><small>${escapeText(prettyTime(row.updatedAt))}</small></button><button type="button" class="a37-history-rename" data-a37-rename="${escapeAttr(row.id)}" aria-label="Rename ${escapeAttr(row.title || 'conversation')}">✎</button><button type="button" class="a37-history-delete" data-a37-delete="${escapeAttr(row.id)}" aria-label="Delete ${escapeAttr(row.title || 'conversation')}">×</button></div>`).join('');
      historyList.querySelectorAll('[data-a37-open]').forEach(button => button.addEventListener('click', () => openSavedConversation(button.dataset.a37Open)));
      historyList.querySelectorAll('[data-a37-delete]').forEach(button => button.addEventListener('click', () => deleteConversation(button.dataset.a37Delete)));
      historyList.querySelectorAll('[data-a37-rename]').forEach(button => button.addEventListener('click', () => renameConversation(button.dataset.a37Rename)));
    } catch (error) {
      historyList.innerHTML = `<p class="a37-history-empty">${escapeText(error.message || 'Could not load AI history.')}</p>`;
    }
  }
  async function openSavedConversation(id) {
    if (!activeUser || !id || busy) return;
    try {
      const api = window.UniversalExperience.AIConversationService;
      const rows = await api.list(30);
      const selected = rows.find(row => row.id === id);
      if (!selected) throw new Error('This conversation is no longer available.');
      const savedMessages = await api.messages(id, 100);
      conversationId = id;
      sessionId = selected.sessionId || '';
      messages.replaceChildren();
      if (!savedMessages.length) addMessage('Continue this conversation. What would you like to ask?', 'assistant');
      savedMessages.forEach(row => addMessage(row.content || '', row.role === 'user' ? 'user' : 'assistant'));
      setHistoryOpen(false);
      input.focus();
    } catch (error) { addMessage(error.message || 'Could not open that conversation.', 'assistant'); }
  }
  async function renameConversation(id) {
    if (!activeUser || !id || busy) return;
    try {
      const rows = await window.UniversalExperience.AIConversationService.list(30);
      const selected = rows.find(row => row.id === id);
      if (!selected) throw new Error('This conversation is no longer available.');
      const title = window.prompt('Rename this conversation:', selected.title || 'New conversation');
      if (title === null) return;
      const cleanTitle = title.trim().slice(0, 100);
      if (!cleanTitle) throw new Error('Conversation title cannot be empty.');
      await window.UniversalExperience.AIConversationService.rename(id, cleanTitle);
      await loadHistory();
    } catch (error) { addMessage(error.message || 'Could not rename this conversation.', 'assistant'); }
  }

  async function deleteConversation(id) {
    if (!activeUser || !id || busy) return;
    if (!window.confirm('Delete this AI conversation and its saved messages?')) return;
    try {
      await window.UniversalExperience.AIConversationService.remove(id);
      if (conversationId === id) resetThread();
      await loadHistory();
    } catch (error) { addMessage(error.message || 'Could not delete this conversation.', 'assistant'); }
  }
  async function clearHistory() {
    if (!activeUser || busy) return;
    if (!window.confirm('Delete all saved AI conversations from your UniTrade account?')) return;
    try {
      await window.UniversalExperience.AIConversationService.clear();
      resetThread();
      historyList.innerHTML = '<p class="a37-history-empty">History cleared.</p>';
    } catch (error) { addMessage(error.message || 'Could not clear AI history.', 'assistant'); }
  }
  function escapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function escapeAttr(value) { return escapeText(value).replace(/`/g, '&#96;'); }

  async function ask(question) {
    const text = String(question || '').trim();
    if (!text || busy) return;
    busy = true;
    addMessage(text, 'user');
    input.value = '';
    input.style.height = 'auto';
    send.disabled = true;
    const status = addMessage('Thinking…', 'status');
    let api = null;
    try {
      if (activeUser && window.UniversalExperience?.AIConversationService) {
        api = window.UniversalExperience.AIConversationService;
        try {
          if (!conversationId) conversationId = await api.create(text.slice(0, 70), '');
          await api.addMessage(conversationId, 'user', text);
        } catch (historyError) { console.warn('AI history could not be saved; continuing the chat without history.', historyError); api = null; conversationId = ''; }
      }
      const response = await fetch('/api/agent37-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, session_id: sessionId || undefined })
      });
      const data = await response.json().catch(() => ({}));
      status.remove();
      if (!response.ok) throw new Error(data.error || 'The assistant is temporarily unavailable.');
      if (data.session_id && data.session_id !== sessionId) {
        sessionId = data.session_id;
        if (!activeUser) { try { localStorage.setItem(storageKey, sessionId); } catch (_) {} }
        else if (conversationId && api) { try { await api.setSessionId(conversationId, sessionId); } catch (historyError) { console.warn('AI session reference could not be saved.', historyError); } }
      }
      const reply = data.reply || "I didn't receive a response. Please try again.";
      addMessage(reply, 'assistant');
      if (activeUser && api && conversationId) { try { await api.addMessage(conversationId, 'assistant', reply); } catch (historyError) { console.warn('AI reply could not be saved to history.', historyError); } }
    } catch (error) {
      status.remove();
      addMessage(error.message || "Couldn't reach the assistant. Please try again later.", 'assistant');
    } finally {
      busy = false;
      send.disabled = false;
      input.focus();
      if (activeUser && !historyPanel.hidden) loadHistory();
    }
  }

  launch.addEventListener('click', () => setOpen(panel.hidden));
  $('.a37-close').addEventListener('click', () => { setOpen(false); launch.focus(); });
  $('[data-a37-new]').addEventListener('click', resetThread);
  historyButton.addEventListener('click', () => setHistoryOpen(historyPanel.hidden));
  $('[data-a37-clear]').addEventListener('click', clearHistory);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) setOpen(false); });
  form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 105) + 'px'; });
  input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); } });
  panel.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => ask(button.dataset.prompt)));

  if (window.unitradeAuth?.onAuthStateChanged) {
    window.unitradeAuth.onAuthStateChanged(user => {
      activeUser = user || null;
      conversationId = '';
      sessionId = '';
      try { if (!activeUser) sessionId = localStorage.getItem(storageKey) || ''; } catch (_) {}
      if (!historyPanel.hidden) loadHistory();
    });
  }
})();
