/* Floating UniTrade Q&A assistant with account-scoped cloud conversation history. */
(() => {
  'use strict';
  const launch = document.createElement('button');
  launch.className = 'gemini-launcher';
  launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.setAttribute('aria-expanded', 'false');
  launch.innerHTML = '<span class="gemini-launcher-mark" aria-hidden="true">✦</span><span>UniTrade AI</span>';

  const panel = document.createElement('section');
  panel.className = 'gemini-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'UniTrade AI assistant');
  panel.innerHTML = `
    <header class="gemini-head">
      <div class="gemini-avatar" aria-hidden="true">U✦</div>
      <div class="gemini-head-copy"><strong>UniTrade Gemini Assistant</strong><small>Campus marketplace guide · Google Gemini</small></div>
      <div class="gemini-head-actions">
        <button type="button" class="gemini-head-button" data-gemini-new>New</button>
        <button type="button" class="gemini-head-button" data-gemini-history aria-expanded="false">History</button>
        <button class="gemini-close" type="button" aria-label="Close assistant">×</button>
      </div>
    </header>
    <section class="gemini-history" hidden aria-label="Saved AI conversations">
      <div class="gemini-history-head"><b>Recent conversations</b><button type="button" data-gemini-clear>Clear history</button></div>
      <div class="gemini-history-list" role="list"></div>
      <p class="gemini-history-note">Saved to your UniTrade account when signed in. Guest conversations are not saved to a UniTrade account.</p>
    </section>
    <div class="gemini-messages" role="log" aria-live="polite" aria-relevant="additions text">
      <div class="gemini-msg assistant">Hi! I can help you navigate UniTrade, compare buying vs. renting, write a listing, understand safety tips, or explore campus exchange features. What would you like to do?</div>
    </div>
    <div class="gemini-quick">
      <button type="button" data-prompt="How do I create a good listing?">Create a listing</button>
      <button type="button" data-prompt="How can I safely rent or borrow an item?">Rent safely</button>
      <button type="button" data-prompt="Explain UniTrade's main features.">Explore features</button>
    </div>
    <form class="gemini-compose">
      <textarea class="gemini-input" rows="1" maxlength="2000" aria-label="Message UniTrade AI" placeholder="Ask about campus trading…"></textarea>
      <button class="gemini-send" type="submit" aria-label="Send message">↑</button>
    </form>
    <div class="gemini-footnote">AI responses can be wrong. Verify listings, prices, identity, and handover details. Never share passwords or payment codes.</div>
  `;
  document.body.append(launch, panel);

  const $ = selector => panel.querySelector(selector);
  const messages = $('.gemini-messages');
  const form = $('.gemini-compose');
  const input = $('.gemini-input');
  const send = $('.gemini-send');
  const historyPanel = $('.gemini-history');
  const historyList = $('.gemini-history-list');
  const historyButton = $('[data-gemini-history]');
  let conversationId = '';
  let activeUser = window.unitradeAuth?.currentUser || null;
  let busy = false;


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
    node.className = `gemini-msg ${who}`;
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
    return node;
  }
  function resetThread() {
    conversationId = '';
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
      historyList.innerHTML = '<p class="gemini-history-empty">Sign in to save AI conversations to your account. Guest conversations are not saved to an account.</p>';
      return;
    }
    historyList.innerHTML = '<p class="gemini-history-empty">Loading conversations…</p>';
    try {
      const rows = await window.UniversalExperience.AIConversationService.list(30);
      if (!rows.length) {
        historyList.innerHTML = '<p class="gemini-history-empty">No saved conversations yet.</p>';
        return;
      }
      historyList.innerHTML = rows.map(row => `<div class="gemini-history-row" role="listitem"><button type="button" class="gemini-history-open ${row.id === conversationId ? 'active' : ''}" data-gemini-open="${escapeAttr(row.id)}"><b>${escapeText(row.title || 'New conversation')}</b><small>${escapeText(prettyTime(row.updatedAt))}</small></button><button type="button" class="gemini-history-rename" data-gemini-rename="${escapeAttr(row.id)}" aria-label="Rename ${escapeAttr(row.title || 'conversation')}">✎</button><button type="button" class="gemini-history-delete" data-gemini-delete="${escapeAttr(row.id)}" aria-label="Delete ${escapeAttr(row.title || 'conversation')}">×</button></div>`).join('');
      historyList.querySelectorAll('[data-gemini-open]').forEach(button => button.addEventListener('click', () => openSavedConversation(button.dataset.geminiOpen)));
      historyList.querySelectorAll('[data-gemini-delete]').forEach(button => button.addEventListener('click', () => deleteConversation(button.dataset.geminiDelete)));
      historyList.querySelectorAll('[data-gemini-rename]').forEach(button => button.addEventListener('click', () => renameConversation(button.dataset.geminiRename)));
    } catch (error) {
      historyList.innerHTML = `<p class="gemini-history-empty">${escapeText(error.message || 'Could not load AI history.')}</p>`;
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
      historyList.innerHTML = '<p class="gemini-history-empty">History cleared.</p>';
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
      const response = await fetch('/api/gemini-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const data = await response.json().catch(() => ({}));
      status.remove();
      if (!response.ok) throw new Error(data.error || 'The assistant is temporarily unavailable.');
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
  $('.gemini-close').addEventListener('click', () => { setOpen(false); launch.focus(); });
  $('[data-gemini-new]').addEventListener('click', resetThread);
  historyButton.addEventListener('click', () => setHistoryOpen(historyPanel.hidden));
  $('[data-gemini-clear]').addEventListener('click', clearHistory);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) setOpen(false); });
  form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 105) + 'px'; });
  input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); } });
  panel.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => ask(button.dataset.prompt)));

  if (window.unitradeAuth?.onAuthStateChanged) {
    window.unitradeAuth.onAuthStateChanged(user => {
      activeUser = user || null;
      conversationId = '';
          if (!historyPanel.hidden) loadHistory();
    });
  }
})();
