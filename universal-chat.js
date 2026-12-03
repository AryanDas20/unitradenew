/* Optional full-screen chat workspace: direct/group messaging + private staged attachments. */
(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const stamp = () => firebase.firestore.FieldValue.serverTimestamp();
  let auth, db, me = null, profile = {}, conversations = [], classmates = [], currentChat = null;
  let stopChats = null, stopMessages = null, staged = [], chatSearchTerm = '', communicationPrefs = {};

  function toast(message, detail = '', kind = 'info') {
    const node = document.createElement('div');
    node.className = `uct-toast ${kind}`;
    node.setAttribute('role', 'status');
    node.textContent = detail ? `${message} — ${detail}` : message;
    document.body.append(node);
    window.setTimeout(() => node.remove(), 5000);
  }
  function requireReady() {
    if (!me || !db || !profile.collegeKey || !me.emailVerified) {
      toast('Campus chat is not ready', 'Sign in, verify your email and complete your campus profile first.', 'error');
      return false;
    }
    return true;
  }
  function escapeHtml(text) { return esc(text); }

  function mount() {
    const root = document.createElement('div');
    root.id = 'universalChatRoot';
    root.innerHTML = `
      <section class="uct-overlay" id="uctOverlay" hidden aria-label="Chat workspace">
        <div class="uct-shell">
          <aside class="uct-sidebar" id="uctSidebar">
            <header class="uct-sidebar-head"><div><span class="uct-eyebrow">UNIVERSAL MESSAGING</span><h2>Messages</h2><p id="uctAccountLabel">Your campus conversations</p></div><button class="uct-icon" id="uctClose" aria-label="Close chat">×</button></header>
            <div class="uct-sidebar-tools"><input id="uctSearch" type="search" placeholder="Search conversations or students" aria-label="Search conversations or students"><div class="uct-tool-row"><button type="button" id="uctNewDirect">New chat</button><button type="button" id="uctNewGroup">Create group</button></div></div>
            <div class="uct-list" id="uctConversationList" aria-label="Conversation list"></div>
            <div class="uct-people" id="uctPeople" hidden><div class="uct-list-head"><b>Students in your campus</b><button id="uctBackList" type="button">Back</button></div><div id="uctPeopleList"></div></div>
            <div class="uct-create" id="uctCreateGroup" hidden><div class="uct-list-head"><b>Create a group</b><button id="uctCancelGroup" type="button">Cancel</button></div><label>Group name<input id="uctGroupName" maxlength="80" placeholder="e.g. Hostel Block 4 Exchange"></label><label>Description<input id="uctGroupDescription" maxlength="300" placeholder="What is this group for?"></label><div class="uct-member-pick" id="uctMemberPick"></div><button class="uct-primary" id="uctCreateGroupSubmit" type="button">Create group</button></div>
          </aside>
          <main class="uct-main" id="uctMain">
            <header class="uct-chat-head"><button class="uct-back-mobile" id="uctMobileBack" aria-label="Back to conversations">←</button><div class="uct-chat-avatar" id="uctChatAvatar">U</div><div class="uct-chat-title"><b id="uctChatTitle">Choose a conversation</b><small id="uctChatSub">Messages stay visible to conversation members</small></div><button type="button" class="uct-details-btn" id="uctDetailsBtn" disabled>Details</button></header>
            <div class="uct-welcome" id="uctWelcome"><div class="uct-welcome-icon">↔</div><h3>Your conversations, in one place</h3><p>Start a direct message or create a group. Files are previewed before sending and stored in private storage.</p><button type="button" id="uctWelcomeNew">Start a conversation</button></div>
            <div class="uct-messages" id="uctMessages" role="log" aria-live="polite" hidden></div>
            <div class="uct-staged" id="uctStaged" hidden></div>
            <form class="uct-composer" id="uctComposer" hidden>
              <input id="uctFiles" type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/webm">
              <button type="button" class="uct-attach" id="uctAttach" aria-label="Attach files" title="Attach files">＋</button>
              <textarea id="uctMessageInput" rows="1" maxlength="2000" placeholder="Write a message…" aria-label="Write a message"></textarea>
              <button class="uct-send" id="uctSend" type="submit">Send</button>
            </form>
            <footer class="uct-secure-note" id="uctSecureNote">Private messages · No public attachment links</footer>
          </main>
        </div>
        <section class="uct-details" id="uctDetails" hidden role="dialog" aria-modal="true" aria-labelledby="uctDetailsTitle"><button class="uct-icon uct-details-close" id="uctDetailsClose" aria-label="Close details">×</button><div id="uctDetailsContent"></div></section>
      </section>`;
    document.body.append(root);
    const launch = document.createElement('button');
    launch.type = 'button'; launch.id = 'uctLaunch'; launch.className = 'uct-launch'; launch.textContent = 'Chat workspace';
    launch.setAttribute('aria-haspopup', 'dialog');
    document.body.append(launch);

    launch.addEventListener('click', openWorkspace);
    $('#uctClose').onclick = closeWorkspace;
    $('#uctSearch').addEventListener('input', e => { chatSearchTerm = e.target.value.trim().toLowerCase(); renderConversationList(); });
    $('#uctNewDirect').onclick = openPeople;
    $('#uctWelcomeNew').onclick = openPeople;
    $('#uctNewGroup').onclick = openGroupCreator;
    $('#uctBackList').onclick = backToConversations;
    $('#uctCancelGroup').onclick = backToConversations;
    $('#uctCreateGroupSubmit').onclick = createGroup;
    $('#uctMobileBack').onclick = backToConversations;
    $('#uctAttach').onclick = () => $('#uctFiles').click();
    $('#uctFiles').addEventListener('change', handleFileSelect);
    $('#uctComposer').addEventListener('submit', sendMessage);
    $('#uctMessageInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#uctComposer').requestSubmit(); } });
    $('#uctMessageInput').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 130) + 'px'; });
    $('#uctDetailsBtn').onclick = showDetails;
    $('#uctDetailsClose').onclick = () => { $('#uctDetails').hidden = true; };
    $('#uctOverlay').addEventListener('click', e => { if (e.target === $('#uctOverlay')) closeWorkspace(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#uctOverlay').hidden) closeWorkspace(); });
    window.addEventListener('unitrade:open-chat-workspace', openWorkspace);
  }

  function openWorkspace() {
    if (!requireReady()) return;
    $('#uctOverlay').hidden = false;
    $('#uctAccountLabel').textContent = profile.name || me.email || 'Signed-in user';
    $('#uctSidebar').classList.remove('mobile-hidden');
    $('#uctMain').classList.remove('mobile-active');
    loadConversations();
  }
  function closeWorkspace() {
    $('#uctOverlay').hidden = true;
    if (stopMessages) { stopMessages(); stopMessages = null; }
    if (stopChats) { stopChats(); stopChats = null; }
    currentChat = null;
  }
  function renderConversationList() {
    const host = $('#uctConversationList');
    const rows = conversations.filter(c => {
      const title = c.type === 'group' ? c.groupName : (c.participantNames?.[(c.participants || []).find(id => id !== me.uid)] || 'Conversation');
      return !chatSearchTerm || `${title} ${c.lastMessage || ''}`.toLowerCase().includes(chatSearchTerm);
    });
    host.innerHTML = rows.length ? rows.map(c => {
      const group = c.type === 'group' || c.isGroup || (c.participants || []).length > 2;
      const other = (c.participants || []).find(id => id !== me.uid);
      const name = group ? (c.groupName || 'Group conversation') : (c.participantNames?.[other] || 'Student');
      const detail = group ? `${(c.participants || []).length} members` : (c.lastMessage || 'Start a conversation');
      return `<button type="button" class="uct-conversation ${currentChat?.id === c.id ? 'active' : ''}" data-uct-chat="${esc(c.id)}"><span class="uct-row-avatar">${group ? '👥' : esc(name.slice(0,1).toUpperCase())}</span><span class="uct-row-copy"><b>${esc(name)}</b><small>${esc(detail)}</small></span><span class="uct-row-time">${c.updatedAt?.toDate ? esc(c.updatedAt.toDate().toLocaleDateString()) : ''}</span></button>`;
    }).join('') : '<p class="uct-empty">No conversations yet. Start a direct chat or create a group.</p>';
    host.querySelectorAll('[data-uct-chat]').forEach(button => button.addEventListener('click', () => {
      const selected = conversations.find(c => c.id === button.dataset.uctChat);
      if (selected) openConversation(selected);
    }));
  }
  function loadConversations() {
    if (!db || !me) return;
    if (stopChats) stopChats();
    stopChats = db.collection('chats').where('participants', 'array-contains', me.uid).limit(60).onSnapshot(snapshot => {
      conversations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(c => Array.isArray(c.participants) && c.participants.includes(me.uid) && (c.status || 'active') === 'active').sort((a,b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      renderConversationList();
      if (currentChat) currentChat = conversations.find(c => c.id === currentChat.id) || currentChat;
    }, error => { console.error('Chat list listener', error); toast('Could not load conversations', error.message, 'error'); });
  }
  function openPeople() {
    if (!requireReady()) return;
    $('#uctConversationList').hidden = true;
    $('#uctPeople').hidden = false;
    $('#uctCreateGroup').hidden = true;
    $('#uctPeopleList').innerHTML = '<p class="uct-empty">Loading campus profiles…</p>';
    db.collection('publicProfiles').where('collegeKey','==',profile.collegeKey).where('profileVisibility','in',['campus','public']).limit(100).get().then(snapshot => {
      classmates = snapshot.docs.map(d => ({ uid: d.id, ...d.data() })).filter(p => p.uid !== me.uid && p.accountActive === true);
      renderPeople();
      $('#uctSidebar').classList.remove('mobile-hidden');
    }).catch(error => { console.error(error); $('#uctPeopleList').innerHTML = '<p class="uct-empty">Could not load campus profiles. Deploy the matching Firestore rules and index.</p>'; });
  }
  function renderPeople() {
    const host = $('#uctPeopleList');
    const query = ($('#uctSearch').value || '').toLowerCase();
    const rows = classmates.filter(p => `${p.name||''} ${p.course||''} ${p.hostel||''}`.toLowerCase().includes(query));
    host.innerHTML = rows.length ? rows.map(p => `<article class="uct-person"><span class="uct-row-avatar">${esc((p.name||'S').slice(0,1).toUpperCase())}</span><span><b>${esc(p.name||'Student')}</b><small>${esc(p.course||'Student')} · ${esc(p.year||'')}</small></span><button type="button" data-uct-dm="${esc(p.uid)}">Message</button></article>`).join('') : '<p class="uct-empty">No matching students were found.</p>';
    host.querySelectorAll('[data-uct-dm]').forEach(button => button.onclick = () => startDirect(button.dataset.uctDm));
  }
  async function startDirect(otherUid) {
    if (!requireReady() || otherUid === me.uid) return;
    const person = classmates.find(p => p.uid === otherUid);
    if (!person) return toast('Student not found', 'Refresh the campus directory and try again.', 'error');
    const participants = [me.uid, otherUid].sort();
    const id = participants.join('_');
    const ref = db.collection('chats').doc(id);
    await ref.set({ type: 'direct', participants, participantNames: { [me.uid]: profile.name || me.displayName || 'Student', [otherUid]: person.name || 'Student' }, collegeKey: profile.collegeKey, updatedAt: stamp() }, { merge: true });
    const snapshot = await ref.get();
    const row = { id, ...snapshot.data() };
    loadConversations();
    openConversation(row);
  }
  function openGroupCreator() {
    if (!requireReady()) return;
    $('#uctConversationList').hidden = true;
    $('#uctPeople').hidden = true;
    $('#uctCreateGroup').hidden = false;
    $('#uctGroupName').value = '';
    $('#uctGroupDescription').value = '';
    $('#uctMemberPick').innerHTML = '<p class="uct-empty">Loading students…</p>';
    db.collection('publicProfiles').where('collegeKey','==',profile.collegeKey).where('profileVisibility','in',['campus','public']).limit(100).get().then(snapshot => {
      classmates = snapshot.docs.map(d => ({ uid:d.id, ...d.data() })).filter(p => p.uid !== me.uid && p.accountActive === true);
      $('#uctMemberPick').innerHTML = classmates.length ? classmates.map(p => `<label class="uct-member"><input type="checkbox" value="${esc(p.uid)}"><span><b>${esc(p.name||'Student')}</b><small>${esc(p.course||'')}</small></span></label>`).join('') : '<p class="uct-empty">No other active students found.</p>';
    }).catch(error => { console.error(error); $('#uctMemberPick').innerHTML = '<p class="uct-empty">Campus directory is unavailable.</p>'; });
  }
  async function groupApi(payload) {
    const user = auth.currentUser;
    if (!user) throw new Error('Sign in again to manage this group.');
    const response = await fetch('/api/group-chat', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${await user.getIdToken()}` }, body:JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Group operation failed.');
    return data;
  }
  async function createGroup() {
    const button = $('#uctCreateGroupSubmit');
    const name = $('#uctGroupName').value.trim();
    const description = $('#uctGroupDescription').value.trim();
    const memberUids = [...$('#uctMemberPick').querySelectorAll('input:checked')].map(input => input.value);
    if (name.length < 2 || memberUids.length < 2) return toast('Complete group details', 'Add a name and select at least two other students.', 'error');
    button.disabled = true; button.textContent = 'Creating…';
    try {
      const result = await groupApi({ action:'create', name, description, memberUids });
      window.UniversalExperience?.ActivityService?.record('chat.group_created','Created a group conversation','chat',{targetType:'chat',targetId:result.chatId}).catch(()=>{});
      toast('Group created', `${memberUids.length + 1} members can now chat.`, 'success');
      const snap = await db.collection('chats').doc(result.chatId).get();
      const row = { id:result.chatId, ...snap.data() };
      loadConversations(); openConversation(row);
    } catch (error) { toast('Group could not be created', error.message, 'error'); }
    finally { button.disabled = false; button.textContent = 'Create group'; }
  }
  function backToConversations() {
    if (stopMessages) { stopMessages(); stopMessages = null; }
    currentChat = null; staged.forEach(x => x.url && URL.revokeObjectURL(x.url)); staged = [];
    $('#uctStaged').hidden = true; $('#uctComposer').hidden = true; $('#uctMessages').hidden = true; $('#uctWelcome').hidden = false;
    $('#uctPeople').hidden = true; $('#uctCreateGroup').hidden = true; $('#uctConversationList').hidden = false;
    $('#uctSidebar').classList.remove('mobile-hidden'); $('#uctMain').classList.remove('mobile-active'); $('#uctDetailsBtn').disabled = true;
    renderConversationList();
  }
  function openConversation(conversation) {
    currentChat = conversation;
    if (stopMessages) stopMessages();
    const group = conversation.type === 'group' || conversation.isGroup || (conversation.participants || []).length > 2;
    const other = (conversation.participants || []).find(id => id !== me.uid);
    const title = group ? (conversation.groupName || 'Group conversation') : (conversation.participantNames?.[other] || 'Conversation');
    $('#uctChatTitle').textContent = title;
    $('#uctChatSub').textContent = group ? `${(conversation.participants||[]).length} members · ${conversation.admins?.includes(me.uid) ? 'Administrator' : 'Member'}` : 'Direct conversation · Only you and the other member can read it';
    $('#uctChatAvatar').textContent = group ? '👥' : title.slice(0,1).toUpperCase();
    $('#uctWelcome').hidden = true; $('#uctMessages').hidden = false; $('#uctComposer').hidden = false;
    $('#uctSidebar').classList.add('mobile-hidden'); $('#uctMain').classList.add('mobile-active'); $('#uctDetailsBtn').disabled = !group;
    $('#uctPeople').hidden = true; $('#uctCreateGroup').hidden = true; $('#uctConversationList').hidden = false;
    const host = $('#uctMessages');
    stopMessages = db.collection('chats').doc(conversation.id).collection('messages').orderBy('createdAt','desc').limit(100).onSnapshot(snapshot => {
      const rows = snapshot.docs.map(d => ({ id:d.id, ...d.data() })).reverse();
      host.innerHTML = rows.length ? rows.map(message => renderMessage(message, group)).join('') : '<p class="uct-empty uct-no-messages">This is the beginning of the conversation.</p>';
      host.querySelectorAll('[data-uct-file]').forEach(button => button.onclick = () => openAttachment(button.dataset.uctFile, button.dataset.uctName));
      host.querySelectorAll('[data-uct-profile]').forEach(button => button.onclick = () => window.dispatchEvent(new CustomEvent('unitrade:show-profile', { detail:{ uid:button.dataset.uctProfile } })));
      markRead(rows);
      host.scrollTop = host.scrollHeight;
    }, error => { console.error(error); toast('Messages unavailable', error.message, 'error'); });
    renderConversationList();
  }
  function renderMessage(message, group) {
    const mine = message.senderUid === me.uid;
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    const attachmentHtml = attachments.map(file => `<button class="uct-attachment-card" type="button" data-uct-file="${esc(file.path)}" data-uct-name="${esc(file.name)}"><span>${file.type?.startsWith('image/') ? '▧' : file.type === 'application/pdf' ? 'PDF' : 'FILE'}</span><span><b>${esc(file.name)}</b><small>${esc(formatBytes(file.size))} · Private file</small></span><i>Open</i></button>`).join('');
    return `<article class="uct-message ${mine?'mine':''}" data-message="${esc(message.id)}"><div class="uct-message-head">${group ? `<button type="button" data-uct-profile="${esc(message.senderUid)}">${esc(mine?'You':message.senderName||'Student')}</button>` : `<b>${mine?'You':esc(message.senderName||'Student')}</b>`}</div>${message.text ? `<p>${esc(message.deleted?'Message deleted':message.text)}</p>` : ''}${attachmentHtml}<footer>${message.createdAt?.toDate ? esc(message.createdAt.toDate().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})) : 'Sending…'}${message.edited?' · edited':''}${mine && Array.isArray(message.readBy) && message.readBy.some(uid=>uid!==me.uid)?' · seen':''}</footer></article>`;
  }
  function formatBytes(size) { const n = Number(size)||0; return n < 1024*1024 ? `${Math.max(1,Math.round(n/1024))} KB` : `${(n/1024/1024).toFixed(1)} MB`; }
  async function markRead(rows) {
    const unread = rows.filter(row => row.senderUid !== me.uid && (!Array.isArray(row.readBy) || !row.readBy.includes(me.uid))).slice(-30);
    for (const message of unread) {
      db.collection('chats').doc(currentChat.id).collection('messages').doc(message.id).update({ readBy:firebase.firestore.FieldValue.arrayUnion(me.uid) }).catch(() => {});
    }
  }
  async function handleFileSelect(event) {
    const files = [...(event.target.files || [])];
    const allowed = new Set(['image/jpeg','image/png','image/webp','image/gif','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/wav','audio/webm']);
    const next = [];
    for (const file of files) {
      if (!allowed.has(file.type) || file.size <= 0 || file.size > 15*1024*1024) { toast('File not added', `${file.name} has an unsupported type or is larger than 15 MB.`, 'error'); continue; }
      if (staged.length + next.length >= 5) { toast('Attachment limit reached', 'Send up to five files in one message.', 'error'); break; }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
      next.push({ file, url:previewUrl });
    }
    staged = [...staged, ...next]; event.target.value = ''; renderStaged();
  }
  function renderStaged() {
    const host = $('#uctStaged');
    host.hidden = !staged.length;
    host.innerHTML = staged.map((item,index) => `<div class="uct-staged-item">${item.url?`<img src="${item.url}" alt="Selected image preview">`:'<span class="uct-file-glyph">▤</span>'}<span><b>${esc(item.file.name)}</b><small>${formatBytes(item.file.size)} · Ready to send</small></span><button type="button" data-remove-stage="${index}" aria-label="Remove ${esc(item.file.name)}">×</button></div>`).join('');
    host.querySelectorAll('[data-remove-stage]').forEach(button => button.onclick = () => { const item=staged.splice(Number(button.dataset.removeStage),1)[0]; if(item?.url)URL.revokeObjectURL(item.url); renderStaged(); });
  }
  async function sendMessage(event) {
    event.preventDefault();
    if (!requireReady() || !currentChat) return;
    const input = $('#uctMessageInput');
    const text = input.value.trim();
    if (!text && !staged.length) return;
    const button = $('#uctSend'); button.disabled = true;
    let uploaded = [];
    try {
      const storage = window.UniTradeStorage;
      if (staged.length && !storage?.uploadChatAttachment) throw new Error('Secure chat storage is not loaded. Refresh and try again.');
      const files = [...staged];
      for (let index=0; index<files.length; index++) {
        button.textContent = `Uploading ${index+1}/${files.length}…`;
        uploaded.push(await storage.uploadChatAttachment(files[index].file, currentChat.id));
      }
      const message = { senderUid:me.uid, senderName:profile.name || me.displayName || 'Student', text:text.slice(0,2000), attachments:uploaded, readBy:[me.uid], createdAt:stamp() };
      await db.collection('chats').doc(currentChat.id).collection('messages').add(message);
      await db.collection('chats').doc(currentChat.id).set({ lastMessage:(text || `${uploaded.length} attachment${uploaded.length===1?'':'s'}`).slice(0,120), updatedAt:stamp() }, { merge:true });
      window.UniversalExperience?.ActivityService?.record('chat.message_sent','Sent a conversation message','chat',{targetType:'chat',targetId:currentChat.id}).catch(()=>{});
      const members = (currentChat.participants || []).filter(uid => uid !== me.uid);
      const isGroup = currentChat.type === 'group' || currentChat.isGroup || members.length > 1;
      const shouldNotify = communicationPrefs.inApp !== false && (isGroup ? communicationPrefs.groupChat !== false : communicationPrefs.chat !== false);
      const title = isGroup ? currentChat.groupName || 'your group' : profile.name || 'A student';
      if (shouldNotify) await Promise.all(members.map(uid => db.collection('users').doc(uid).collection('notifications').add({ type:'message', title:`New message in ${title}`, message:'You received a message. Open UniTrade to read it.', senderUid:me.uid, senderName:profile.name || 'Student', chatId:currentChat.id, read:false, createdAt:stamp() }).catch(error => console.warn('Message notification failed', error))));
      input.value=''; input.style.height='auto'; staged.forEach(item => item.url && URL.revokeObjectURL(item.url)); staged=[]; renderStaged();
    } catch (error) {
      // If a later upload/message step fails, uploaded files are owner-addressable and can be safely retried or cleaned up.
      toast('Message not sent', error.message || 'Check your connection and storage configuration.', 'error');
    } finally { button.disabled=false; button.textContent='Send'; input.focus(); }
  }
  async function openAttachment(path, name) {
    try {
      const url = await window.UniTradeStorage.getChatAttachmentUrl(currentChat.id, path);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) toast('Attachment link ready', 'Your browser blocked the new tab. Allow pop-ups for this site.', 'info');
    } catch (error) { toast('Attachment unavailable', error.message, 'error'); }
  }
  async function showDetails() {
    if (!currentChat || !(currentChat.type === 'group' || currentChat.isGroup || (currentChat.participants||[]).length > 2)) return;
    const group = currentChat;
    const admin = (group.admins||[]).includes(me.uid);
    $('#uctDetailsContent').innerHTML = `<span class="uct-eyebrow">GROUP INFORMATION</span><h2 id="uctDetailsTitle">${esc(group.groupName||'Group')}</h2><p>${esc(group.description||'No group description added.')}</p><div class="uct-detail-meta"><span>${(group.participants||[]).length} members</span><span>${admin?'Administrator':'Member'}</span><span>Created ${group.createdAt?.toDate?esc(group.createdAt.toDate().toLocaleDateString()):'recently'}</span></div><h3>Members</h3><div class="uct-member-list">${(group.participants||[]).map(uid=>`<div><span><b>${esc(group.participantNames?.[uid]||'Student')}</b><small>${(group.admins||[]).includes(uid)?'Administrator':'Member'}</small></span>${admin&&uid!==group.createdBy?`<button type="button" data-remove-member="${esc(uid)}">Remove</button>`:''}</div>`).join('')}</div>${admin?`<form id="uctEditGroupForm"><label>Group name<input name="name" value="${esc(group.groupName||'')}" maxlength="80" required></label><label>Description<input name="description" value="${esc(group.description||'')}" maxlength="300"></label><button class="uct-primary" type="submit">Save group details</button></form><button class="uct-secondary" type="button" id="uctAddMember">Add member</button>`:''}<button class="uct-danger" type="button" id="uctLeaveGroup">Leave group</button>`;
    $('#uctDetails').hidden=false;
    $('#uctDetailsContent').querySelectorAll('[data-remove-member]').forEach(button => button.onclick = () => manageGroup({ action:'remove-member', memberUid:button.dataset.removeMember }, 'Member removed.'));
    $('#uctEditGroupForm')?.addEventListener('submit', e => { e.preventDefault(); const form=new FormData(e.currentTarget); manageGroup({ action:'update', name:form.get('name'), description:form.get('description') }, 'Group details updated.'); });
    $('#uctAddMember')?.addEventListener('click', addMember);
    $('#uctLeaveGroup').onclick = () => { if (confirm('Leave this group? You will no longer be able to read its messages.')) manageGroup({ action:'leave' }, 'You left the group.'); };
  }
  async function addMember() {
    try {
      const snap = await db.collection('publicProfiles').where('collegeKey','==',profile.collegeKey).where('profileVisibility','in',['campus','public']).limit(100).get();
      const available = snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.uid!==me.uid && !(currentChat.participants||[]).includes(p.uid) && p.accountActive===true);
      if (!available.length) return toast('No available members', 'Everyone in the current directory is already in this group.');
      const selection = prompt(`Enter the exact student name to add:\n${available.map(p=>p.name).join('\n')}`);
      if (!selection) return;
      const chosen = available.find(p=>p.name.toLowerCase()===selection.trim().toLowerCase());
      if (!chosen) return toast('Student not found', 'Use a name shown in the group member picker.', 'error');
      await manageGroup({ action:'add-member', memberUid:chosen.uid }, `${chosen.name} was added.`);
    } catch (error) { toast('Could not load campus members', error.message, 'error'); }
  }
  async function manageGroup(payload, success) {
    try {
      await groupApi({ ...payload, chatId:currentChat.id });
      toast('Group updated', success, 'success');
      $('#uctDetails').hidden=true;
      const snap=await db.collection('chats').doc(currentChat.id).get();
      if (snap.exists) { currentChat={id:snap.id,...snap.data()}; openConversation(currentChat); }
      else backToConversations();
    } catch (error) { toast('Group update failed', error.message, 'error'); }
  }

  function init() {
    if (!window.unitradeFirebaseReady || !window.unitradeAuth || !window.unitradeDb) return;
    auth=window.unitradeAuth; db=window.unitradeDb;
    auth.onAuthStateChanged(async user => {
      if (stopChats) { stopChats(); stopChats=null; }
      if (stopMessages) { stopMessages(); stopMessages=null; }
      me=user; profile={}; conversations=[]; communicationPrefs={};
      $('#uctLaunch').hidden=!user;
      if (!user) { if (!$('#uctOverlay').hidden) closeWorkspace(); return; }
      try {
        const snap=await db.collection('users').doc(user.uid).get();
        profile=snap.exists?snap.data():{};
        try { const prefs=await db.collection('users').doc(user.uid).collection('settings').doc('preferences').get(); communicationPrefs=prefs.exists?(prefs.data().communication||{}):{}; } catch (_) { communicationPrefs={}; }
        if (!profile.collegeKey && profile.college) profile.collegeKey=profile.college.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
        if (user.emailVerified && profile.collegeKey) $('#uctLaunch').hidden=false;
      } catch (error) { console.warn('Chat workspace profile load failed', error); }
    });
    window.addEventListener('unitrade:profile-updated', async () => {
      if (!me) return;
      try {
        const snap=await db.collection('users').doc(me.uid).get();
        profile=snap.exists?snap.data():{};
        if (!profile.collegeKey && profile.college) profile.collegeKey=profile.college.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
        $('#uctLaunch').hidden=!(me.emailVerified && profile.collegeKey);
      } catch (error) { console.warn('Chat profile refresh failed', error); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mount(); init(); }, { once:true });
  else { mount(); init(); }
})();
