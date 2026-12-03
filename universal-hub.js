/* Account hub, profile editor, settings, activity and allow-listed AI Wish UI. */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let user=null, profile={}, preferences={}, activeTab='overview', avatarFile=null, bannerFile=null, avatarRemoved=false, bannerRemoved=false, proposal=null;
  const UX = () => window.UniversalExperience;
  function notify(message, kind='info') {
    const node=document.createElement('div'); node.className=`uxh-toast ${kind}`; node.textContent=message; node.setAttribute('role','status'); document.body.append(node); setTimeout(()=>node.remove(),4500);
  }
  function modalOpen() { const root=$('#modalRoot'); if(!root) return; root.hidden=false; root.querySelectorAll(':scope > .modal').forEach(m=>m.hidden=true); $('#universalHubModal').hidden=false; document.body.classList.add('modal-open'); }
  function modalClose() { $('#universalHubModal').hidden=true; const root=$('#modalRoot'); root.hidden=true; document.body.classList.remove('modal-open'); }
  function completion(p) {
    const fields=['name','photoURL','bio','college','course','year','jobTitle','skills'];
    return Math.round(fields.filter(key=>Array.isArray(p[key])?p[key].length>0:!!String(p[key]||'').trim()).length/fields.length*100);
  }
  function tabsMarkup() {
    const tabs=[['overview','Overview'],['profile','Personal & professional'],['activity','Activity'],['notifications','Notifications'],['preferences','Preferences'],['security','Security'],['ai','AI Wish']];
    return tabs.map(([id,label])=>`<button type="button" data-uxh-tab="${id}" class="uxh-tab ${activeTab===id?'active':''}">${label}</button>`).join('');
  }
  function render() {
    const nav=$('#uxhTabs'); if(nav) nav.innerHTML=tabsMarkup();
    const host=$('#uxhContent'); if(!host) return;
    const c=completion(profile);
    if(activeTab==='overview') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">YOUR ACCOUNT</span><h2>Welcome, ${esc(profile.name||user?.displayName||'there')}</h2><p>Your profile, conversations and account preferences in one place.</p></div><div class="uxh-overview-grid"><article class="uxh-card"><div class="uxh-profile-preview"><span class="uxh-avatar">${profile.photoURL?`<img src="${esc(profile.photoURL)}" alt="Profile photo">`:esc((profile.name||'U').slice(0,1).toUpperCase())}</span><div><b>${esc(profile.name||user?.displayName||'User')}</b><small>${esc(profile.jobTitle||profile.course||'UniTrade member')}</small><small>${esc(profile.college||'Campus profile')}</small></div></div><div class="uxh-progress"><span style="width:${c}%"></span></div><div class="uxh-progress-line"><b>${c}% profile completion</b><button data-uxh-goto="profile">Improve profile</button></div></article><article class="uxh-card"><span class="uxh-kicker">ACCOUNT</span><h3>${user?.emailVerified?'Verified email':'Email verification needed'}</h3><p>${esc(user?.email||'')}</p><small>Member since ${profile.createdAt?.toDate?esc(profile.createdAt.toDate().toLocaleDateString()):'account creation'}</small></article><article class="uxh-card"><span class="uxh-kicker">PRIVACY</span><h3>${esc((profile.profileVisibility||'campus').replace(/^./,x=>x.toUpperCase()))} profile</h3><p>${profile.showLastSeen===false?'Last-seen status is hidden.':'Last-seen visibility is enabled.'}</p><button data-uxh-goto="preferences">Review settings</button></article><article class="uxh-card"><span class="uxh-kicker">MESSAGING</span><h3>Campus conversations</h3><p>Direct and group conversations with private file attachments.</p><button data-uxh-chat>Open chat workspace</button></article></div><div class="uxh-quick-actions"><button data-uxh-goto="profile">Edit profile</button><button data-uxh-goto="activity">View activity</button><button data-uxh-goto="ai">Use AI Wish</button><button type="button" data-uxh-share>Share profile</button></div>`;
      host.querySelector('[data-uxh-share]')?.addEventListener('click', shareProfile);
    } else if(activeTab==='profile') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">PROFILE EDITOR</span><h2>Personal and professional profile</h2><p>Only fields relevant to your account need to be completed. Private campus identifiers are not shown publicly.</p></div><form id="uxhProfileForm" class="uxh-form"><div class="uxh-photo-row"><div class="uxh-avatar large" id="uxhAvatarPreview">${profile.photoURL?`<img src="${esc(profile.photoURL)}" alt="Profile preview">`:esc((profile.name||'U').slice(0,1).toUpperCase())}</div><div><b>Profile photograph</b><p>JPG, PNG or WebP · maximum 3 MB</p><label class="uxh-upload">Choose photo<input id="uxhAvatarFile" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="uxh-link" id="uxhRemoveAvatar">Remove photo</button></div></div><div class="uxh-cover-preview" id="uxhCoverPreview" style="${profile.bannerURL?`background-image:url('${esc(profile.bannerURL)}')`:''}"><span>Cover photo</span></div><label class="uxh-upload">Choose cover image<input id="uxhBannerFile" type="file" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="uxh-link" id="uxhRemoveBanner">Remove cover image</button><div class="uxh-field-grid"><label>Full name<input name="name" value="${esc(profile.name||user?.displayName||'')}" maxlength="100" required></label><label>Username <input name="username" value="${esc(profile.username||'')}" maxlength="40" placeholder="Optional · display label only"></label></div><label>Short bio<textarea name="bio" rows="3" maxlength="500">${esc(profile.bio||'')}</textarea></label><div class="uxh-field-grid"><label>Location<input name="city" value="${esc(profile.city||'')}" maxlength="100"></label><label>Website / portfolio<input name="website" type="url" value="${esc(profile.website||'')}" maxlength="300" placeholder="https://example.com"></label></div><div class="uxh-section-label">Professional information</div><div class="uxh-field-grid"><label>Job title<input name="jobTitle" value="${esc(profile.jobTitle||'')}" maxlength="100"></label><label>Organization<input name="organization" value="${esc(profile.organization||'')}" maxlength="120"></label></div><label>Education<input name="education" value="${esc(profile.education||profile.course||'')}" maxlength="200"></label><label>Experience<textarea name="experience" rows="2" maxlength="300">${esc(profile.experience||'')}</textarea></label><label>Skills <small>Comma-separated</small><input name="skills" value="${esc((profile.skills||[]).join(', '))}" maxlength="600"></label><label>Interests <small>Comma-separated</small><input name="interests" value="${esc((profile.interests||[]).join(', '))}" maxlength="600"></label><div class="uxh-section-label">Profile privacy</div><div class="uxh-field-grid"><label>Profile visibility<select name="profileVisibility"><option value="campus" ${(profile.profileVisibility||'campus')==='campus'?'selected':''}>Campus members</option><option value="public" ${profile.profileVisibility==='public'?'selected':''}>Public (same-campus signed-in users can view)</option><option value="private" ${profile.profileVisibility==='private'?'selected':''}>Private</option></select></label><label class="uxh-check"><input type="checkbox" name="showLastSeen" ${profile.showLastSeen===false?'':'checked'}> Show last-seen status</label></div><p class="uxh-note">Email, phone number and student registration ID remain private. UniTrade currently restricts public profile reads to verified members of the same campus.</p><div class="uxh-actions"><button class="uxh-primary" type="submit" id="uxhSaveProfile">Save profile</button><span id="uxhProfileStatus" role="status"></span></div></form>`;
      bindProfileForm();
    } else if(activeTab==='activity') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">ACCOUNT HISTORY</span><h2>Recent activity</h2><p>Private account metadata. Message contents and sensitive identifiers are not recorded here.</p></div><div id="uxhActivityList" class="uxh-activity-list"><p>Loading activity…</p></div>`;
      loadActivity();
    } else if(activeTab==='notifications') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">INBOX</span><h2>Notifications</h2><p>Account and communication updates connected to this account.</p></div><div class="uxh-notification-actions"><button class="uxh-secondary" id="uxhMarkAllRead">Mark all as read</button></div><div id="uxhNotifications" class="uxh-activity-list">Loading notifications…</div>`;
      loadNotifications();
    } else if(activeTab==='preferences') {
      const appearance=preferences.appearance||{}, comm=preferences.communication||{}, privacy=preferences.privacy||{}, accessibility=preferences.accessibility||{};
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">PREFERENCES</span><h2>Make UniTrade feel right</h2><p>Preferences are saved to your account. Some delivery channels require additional deployment setup.</p></div><form id="uxhPrefsForm" class="uxh-form"><div class="uxh-section-label">Appearance</div><div class="uxh-field-grid"><label>Theme<select name="mode"><option value="system" ${(appearance.mode||'system')==='system'?'selected':''}>System</option><option value="light" ${appearance.mode==='light'?'selected':''}>Light</option><option value="dark" ${appearance.mode==='dark'?'selected':''}>Dark</option></select></label><label>Layout<select name="layout"><option value="comfortable" ${(appearance.layout||'comfortable')==='comfortable'?'selected':''}>Comfortable</option><option value="compact" ${appearance.layout==='compact'?'selected':''}>Compact</option></select></label></div><div class="uxh-check-grid"><label class="uxh-check"><input type="checkbox" name="reducedMotion" ${appearance.reducedMotion?'checked':''}> Reduce motion</label><label class="uxh-check"><input type="checkbox" name="compactCards" ${appearance.compactCards?'checked':''}> Compact marketplace cards</label></div><div class="uxh-section-label">Accessibility</div><div class="uxh-field-grid"><label>Text size<select name="fontScale"><option value="normal" ${(accessibility.fontScale||'normal')==='normal'?'selected':''}>Normal</option><option value="small" ${accessibility.fontScale==='small'?'selected':''}>Small</option><option value="large" ${accessibility.fontScale==='large'?'selected':''}>Large</option></select></label><label class="uxh-check"><input type="checkbox" name="highContrast" ${accessibility.highContrast?'checked':''}> High contrast</label></div><label class="uxh-check"><input type="checkbox" name="keyboardNavigation" ${accessibility.keyboardNavigation?'checked':''}> Emphasize keyboard focus</label><div class="uxh-section-label">Communication</div><div class="uxh-check-grid"><label class="uxh-check"><input type="checkbox" name="inApp" ${comm.inApp!==false?'checked':''}> In-app notifications</label><label class="uxh-check"><input type="checkbox" name="chat" ${comm.chat!==false?'checked':''}> Direct message alerts</label><label class="uxh-check"><input type="checkbox" name="groupChat" ${comm.groupChat!==false?'checked':''}> Group message alerts</label><label class="uxh-check"><input type="checkbox" name="messagePreviews" ${comm.messagePreviews?'checked':''}> Show message previews in notifications</label><label class="uxh-check"><input type="checkbox" name="sound" ${comm.sound?'checked':''}> Notification sound (in-app only)</label></div><p class="uxh-note">Email and push delivery are not active in this deployment; these channels are not represented as working toggles.</p><div class="uxh-section-label">Privacy</div><div class="uxh-field-grid"><label>Who can see your profile<select name="profileVisibility"><option value="campus" ${(privacy.profileVisibility||profile.profileVisibility||'campus')==='campus'?'selected':''}>Campus members</option><option value="public" ${(privacy.profileVisibility||profile.profileVisibility)==='public'?'selected':''}>Public within campus directory</option><option value="private" ${(privacy.profileVisibility||profile.profileVisibility)==='private'?'selected':''}>Private</option></select></label><label class="uxh-check"><input type="checkbox" name="showLastSeen" ${(privacy.showLastSeen??profile.showLastSeen)!==false?'checked':''}> Show last seen</label></div><div class="uxh-actions"><button class="uxh-primary" type="submit">Save preferences</button><span id="uxhPrefsStatus" role="status"></span></div></form>`;
      bindPreferences();
    } else if(activeTab==='security') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">ACCOUNT SECURITY</span><h2>Sign-in and security</h2><p>Your password is managed by Firebase Authentication and is never stored in the UniTrade database.</p></div><div class="uxh-security-card"><b>Signed in as</b><p>${esc(user?.email||'')}</p><small>${user?.emailVerified?'Email verified':'Email not verified'} · ${esc(user?.providerData?.map(x=>x.providerId).join(', ')||'Firebase Auth')}</small></div><form id="uxhPasswordForm" class="uxh-form"><div class="uxh-section-label">Change password</div><label>Current password<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>New password<input name="newPassword" type="password" autocomplete="new-password" minlength="8" required></label><button type="submit" class="uxh-primary">Update password</button><p id="uxhSecurityStatus" class="uxh-note" role="status"></p></form><div class="uxh-security-card"><b>Change email address</b><p>Firebase sends a verification link before the new address becomes active.</p><button type="button" class="uxh-secondary" id="uxhChangeEmail">Request email change</button></div><div class="uxh-security-card"><b>Your account data</b><p>Download a JSON copy of your profile, saved preferences, recent activity and notifications. Private chat message contents and marketplace records are not included in this export.</p><button type="button" class="uxh-secondary" id="uxhExportData">Download account data</button></div><div class="uxh-security-card"><b>Active session</b><p>Sign out from this device. Session revocation across all devices and MFA enrollment require a trusted admin workflow and are not exposed in this client-only interface.</p><button type="button" class="uxh-danger" id="uxhSignOut">Log out</button></div>`;
      bindSecurity();
    } else if(activeTab==='ai') {
      host.innerHTML=`<div class="uxh-heading"><span class="uxh-kicker">AI ACTION ASSISTANT</span><h2>AI Wish</h2><p>Describe an account action. The assistant may propose one of the approved actions below; nothing changes until you review and confirm.</p></div><form id="uxhWishForm" class="uxh-wish-form"><textarea name="request" rows="3" maxlength="1000" placeholder="Example: Make my profile private, or update my bio to…" required></textarea><button class="uxh-primary" type="submit">Understand request</button></form><div id="uxhWishProposal" class="uxh-proposal" aria-live="polite"></div><div class="uxh-supported"><b>Supported actions</b><span>Update your name · Update your bio · Change profile visibility · Change light/dark appearance</span><small>AI actions only call predefined functions. Arbitrary database operations and account deletion are blocked.</small></div>`;
      bindWish();
    }
  }
  async function shareProfile() {
    if (!user?.uid) return;
    const url = `${location.origin}${location.pathname}?profile=${encodeURIComponent(user.uid)}`;
    try {
      if (navigator.share) await navigator.share({ title:`${profile.name || 'UniTrade'} profile`, text:'View my UniTrade campus profile', url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); notify('Profile link copied','success'); }
      else window.prompt('Copy your profile link', url);
    } catch (error) { if (error?.name !== 'AbortError') window.prompt('Copy your profile link', url); }
  }
  function switchTab(tab) { activeTab=tab; proposal=null; render(); }
  function applyAccessibility(accessibility={}) {
    document.documentElement.style.fontSize=accessibility.fontScale==='large'?'18px':accessibility.fontScale==='small'?'14px':'';
    document.body.classList.toggle('high-contrast-user',!!accessibility.highContrast);
    document.body.classList.toggle('keyboard-navigation-user',!!accessibility.keyboardNavigation);
    document.body.classList.toggle('reduced-motion-user',!!accessibility.reducedMotion);
  }
  function applyPreferences() {
    const appearance=preferences.appearance||{}, accessibility=preferences.accessibility||{};
    const mode=appearance.mode||'system';
    const theme=mode==='system'?(window.matchMedia?.('(prefers-color-scheme: light)').matches?'light':'dark'):mode;
    if(['light','dark'].includes(theme)) window.dispatchEvent(new CustomEvent('unitrade:apply-theme',{detail:{theme}}));
    document.body.classList.toggle('compact-mode',!!appearance.compactCards || appearance.layout==='compact');
    applyAccessibility({ ...accessibility, reducedMotion:accessibility.reducedMotion ?? appearance.reducedMotion });
  }
  async function loadProfile() {
    user=UX().getCurrentUser();
    if(!user) return;
    profile=await UX().ProfileService.get()||{};
    preferences=await UX().SettingsService.get().catch(()=>({}));
    applyPreferences();
  }
  function bindProfileForm() {
    const form=$('#uxhProfileForm');
    $('#uxhAvatarFile').addEventListener('change',e=>previewImage(e.target.files?.[0],'avatar'));
    $('#uxhBannerFile').addEventListener('change',e=>previewImage(e.target.files?.[0],'banner'));
    $('#uxhRemoveAvatar').onclick=()=>{avatarFile=null;avatarRemoved=true;profile.photoURL='';$('#uxhAvatarPreview').textContent=(profile.name||'U').slice(0,1).toUpperCase();};
    $('#uxhRemoveBanner').onclick=()=>{bannerFile=null;bannerRemoved=true;profile.bannerURL='';$('#uxhCoverPreview').style.backgroundImage='';};
    form.addEventListener('submit',async e=>{
      e.preventDefault(); const data=new FormData(form); const status=$('#uxhProfileStatus'); const button=$('#uxhSaveProfile'); button.disabled=true; button.textContent='Saving…'; status.textContent='';
      const patch={name:String(data.get('name')||'').trim(),username:String(data.get('username')||'').trim().replace(/^@/, '').slice(0,40),bio:String(data.get('bio')||'').trim(),city:String(data.get('city')||'').trim(),website:String(data.get('website')||'').trim(),jobTitle:String(data.get('jobTitle')||'').trim(),organization:String(data.get('organization')||'').trim(),education:String(data.get('education')||'').trim(),experience:String(data.get('experience')||'').trim(),skills:String(data.get('skills')||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,30),interests:String(data.get('interests')||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,30),profileVisibility:String(data.get('profileVisibility')||'campus'),showLastSeen:!!data.get('showLastSeen')};
      const previousAvatarPath=profile.photoPath||'', previousBannerPath=profile.bannerPath||'';
      if(avatarRemoved){patch.photoURL='';patch.photoPath='';}
      if(bannerRemoved){patch.bannerURL='';patch.bannerPath='';}
      let uploaded=[];
      try {
        if(avatarFile){const result=await window.UniTradeStorage.uploadProfileImage(avatarFile,user.uid,'avatar');patch.photoURL=result.url;patch.photoPath=result.path;uploaded.push(result.path);avatarRemoved=false;}
        if(bannerFile){const result=await window.UniTradeStorage.uploadProfileImage(bannerFile,user.uid,'banner');patch.bannerURL=result.url;patch.bannerPath=result.path;uploaded.push(result.path);bannerRemoved=false;}
        await UX().ProfileService.updatePrivate(patch);
        profile={...profile,...patch};
        await UX().ActivityService.record('profile.updated','Updated profile information','profile');
        const obsolete=[(avatarRemoved||patch.photoPath&&patch.photoPath!==previousAvatarPath)?previousAvatarPath:'',(bannerRemoved||patch.bannerPath&&patch.bannerPath!==previousBannerPath)?previousBannerPath:''].filter(Boolean);
        await Promise.all(obsolete.map(path=>window.UniTradeStorage.delete(path).catch(error=>console.warn('Old profile image cleanup failed',error))));
        avatarFile=null;bannerFile=null;avatarRemoved=false;bannerRemoved=false;$('#uxhAvatarFile').value='';$('#uxhBannerFile').value='';
        status.textContent='Profile saved.'; notify('Profile updated','success');
        window.dispatchEvent(new CustomEvent('unitrade:profile-updated'));
        render();
      } catch(error) {
        await Promise.all(uploaded.map(path=>window.UniTradeStorage.delete(path).catch(()=>{})));
        status.textContent=error.message||'Could not save profile.'; notify(status.textContent,'error');
      } finally {button.disabled=false;button.textContent='Save profile';}
    });
  }
  function previewImage(file,kind) {
    if(!file) return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024) { notify('Use JPG, PNG or WebP files up to 3 MB.','error'); return; }
    if(kind==='avatar'){avatarFile=file;avatarRemoved=false;} else {bannerFile=file;bannerRemoved=false;}
    const url=URL.createObjectURL(file);
    if(kind==='avatar') $('#uxhAvatarPreview').innerHTML=`<img src="${url}" alt="Selected profile photo preview">`;
    else $('#uxhCoverPreview').style.backgroundImage=`url('${url}')`;
  }
  async function loadActivity() {
    const host=$('#uxhActivityList');
    try { const rows=await UX().ActivityService.recent(40); host.innerHTML=rows.length?rows.map(row=>`<article class="uxh-activity"><span class="uxh-activity-dot"></span><div><b>${esc(row.label||row.type||'Account activity')}</b><small>${esc(row.module||'account')} · ${row.createdAt?.toDate?esc(row.createdAt.toDate().toLocaleString()):'Recent'}</small></div></article>`).join(''):'<p class="uxh-empty">No account activity recorded yet.</p>'; }
    catch(error) { host.textContent=error.message||'Could not load activity.'; }
  }
  async function loadNotifications() {
    const host=$('#uxhNotifications');
    try { const rows=await UX().NotificationService.list(60); host.innerHTML=rows.length?rows.map(row=>`<article class="uxh-activity ${row.read?'':'unread'}"><span class="uxh-activity-dot"></span><div><b>${esc(row.title||'Notification')}</b><p>${esc(row.message||'')}</p><small>${row.createdAt?.toDate?esc(row.createdAt.toDate().toLocaleString()):'Recent'}</small></div>${row.read?'':`<button data-uxh-read="${esc(row.id)}">Mark read</button>`}<button data-uxh-delete-notification="${esc(row.id)}" aria-label="Delete notification">Delete</button></article>`).join(''):'<p class="uxh-empty">No notifications yet.</p>';
      host.querySelectorAll('[data-uxh-read]').forEach(button=>button.onclick=async()=>{await UX().NotificationService.markRead(button.dataset.uxhRead);loadNotifications();});
      host.querySelectorAll('[data-uxh-delete-notification]').forEach(button=>button.onclick=async()=>{await UX().NotificationService.remove(button.dataset.uxhDeleteNotification);loadNotifications();});
      $('#uxhMarkAllRead').onclick=async()=>{await UX().NotificationService.markAllRead();loadNotifications();notify('Notifications marked as read','success');};
    } catch(error) { host.textContent=error.message||'Could not load notifications.'; }
  }
  function bindPreferences() {
    $('#uxhPrefsForm').addEventListener('submit',async e=>{
      e.preventDefault(); const f=new FormData(e.currentTarget); const value=name=>!!f.get(name);
      const appearance={mode:String(f.get('mode')||'system'),layout:String(f.get('layout')||'comfortable'),reducedMotion:value('reducedMotion'),compactCards:value('compactCards')};
      const communication={inApp:value('inApp'),chat:value('chat'),groupChat:value('groupChat'),messagePreviews:value('messagePreviews'),sound:value('sound')};
      const privacy={profileVisibility:String(f.get('profileVisibility')||'campus'),showLastSeen:value('showLastSeen')};
      const accessibility={fontScale:String(f.get('fontScale')||'normal'),highContrast:value('highContrast'),keyboardNavigation:value('keyboardNavigation'),reducedMotion:value('reducedMotion')};
      try {
        await UX().SettingsService.save('appearance',appearance);
        await UX().SettingsService.save('accessibility',accessibility);
        await UX().SettingsService.save('communication',communication);
        await UX().SettingsService.save('privacy',privacy);
        preferences={appearance,communication,privacy,accessibility};
        if(appearance.mode==='light'||appearance.mode==='dark') window.dispatchEvent(new CustomEvent('unitrade:apply-theme',{detail:{theme:appearance.mode}}));
        else if(appearance.mode==='system') window.dispatchEvent(new CustomEvent('unitrade:apply-theme',{detail:{theme:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}}));
        document.body.classList.toggle('reduced-motion-user',appearance.reducedMotion);
        document.body.classList.toggle('compact-mode',appearance.compactCards || appearance.layout==='compact');
        applyAccessibility(accessibility);
        notify('Preferences saved','success'); $('#uxhPrefsStatus').textContent='Saved to your account.';
      } catch(error) { notify(error.message||'Could not save preferences.','error'); $('#uxhPrefsStatus').textContent=error.message; }
    });
  }
  function bindSecurity() {
    $('#uxhPasswordForm').addEventListener('submit',async e=>{
      e.preventDefault(); const data=new FormData(e.currentTarget); const status=$('#uxhSecurityStatus');
      try {
        const credential=firebase.auth.EmailAuthProvider.credential(user.email,String(data.get('currentPassword')||''));
        await user.reauthenticateWithCredential(credential);
        await user.updatePassword(String(data.get('newPassword')||''));
        await UX().ActivityService.record('security.password_changed','Changed account password','security');
        e.currentTarget.reset(); status.textContent='Password updated.'; notify('Password updated','success');
      } catch(error) { status.textContent=error.code==='auth/requires-recent-login'?'Sign in again and retry.':error.message||'Could not update password.'; notify(status.textContent,'error'); }
    });
    $('#uxhChangeEmail').onclick=async()=>{
      const newEmail=prompt('Enter your new email address:'); if(!newEmail)return;
      const password=prompt('For security, enter your current password to verify this change:'); if(password===null)return;
      try { const credential=firebase.auth.EmailAuthProvider.credential(user.email,password); await user.reauthenticateWithCredential(credential); await user.verifyBeforeUpdateEmail(newEmail.trim()); notify('Verification email sent. Your address changes after you verify the new email.','success'); }
      catch(error) { notify(error.message||'Could not request the email change.','error'); }
    };
    $('#uxhExportData').onclick=async()=>{
      const button=$('#uxhExportData'); button.disabled=true; button.textContent='Preparing export…';
      try {
        const [activity,notifications]=await Promise.all([UX().ActivityService.recent(50),UX().NotificationService.list(100)]);
        const payload={exportedAt:new Date().toISOString(),account:{uid:user.uid,email:user.email,emailVerified:!!user.emailVerified},profile,preferences,activity,notifications};
        const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
        const anchor=document.createElement('a'); anchor.href=url; anchor.download=`unitrade-account-${user.uid.slice(0,8)}.json`; document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
        notify('Account data export prepared','success');
      } catch(error) { notify(error.message||'Could not export account data.','error'); }
      finally { button.disabled=false; button.textContent='Download account data'; }
    };
    $('#uxhSignOut').onclick=async()=>{ if(confirm('Sign out of UniTrade on this device?')) { await window.unitradeAuth.signOut(); modalClose(); notify('Signed out','success'); } };
  }
  function registerActions() {
    const actions=UX().ActionService;
    actions.register('profile.updateBio',{label:'Update profile biography',permission:u=>!!u,validate:a=>typeof a.bio==='string'&&a.bio.length<=500,execute:async a=>{await UX().ProfileService.updatePrivate({bio:a.bio});profile.bio=a.bio;}});
    actions.register('profile.updateName',{label:'Update profile name',permission:u=>!!u,validate:a=>typeof a.name==='string'&&a.name.trim().length>0&&a.name.length<=100,execute:async a=>{await UX().ProfileService.updatePrivate({name:a.name.trim()});profile.name=a.name.trim();}});
    actions.register('profile.setVisibility',{label:'Change profile visibility',permission:u=>!!u,validate:a=>['campus','public','private'].includes(a.visibility),execute:async a=>{await UX().ProfileService.updatePrivate({profileVisibility:a.visibility});profile.profileVisibility=a.visibility;}});
    actions.register('settings.setAppearance',{label:'Change appearance',permission:u=>!!u,validate:a=>['light','dark','system'].includes(a.mode),execute:async a=>{await UX().SettingsService.save('appearance',{...(preferences.appearance||{}),mode:a.mode});const theme=a.mode==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):a.mode;window.dispatchEvent(new CustomEvent('unitrade:apply-theme',{detail:{theme}}));}});
  }
  function bindWish() {
    $('#uxhWishForm').addEventListener('submit',async e=>{
      e.preventDefault(); const request=String(new FormData(e.currentTarget).get('request')||'').trim(); const panel=$('#uxhWishProposal'); panel.textContent='Understanding the request…'; proposal=null;
      try {
        const token=await user.getIdToken();
        const response=await fetch('/api/agent37-action',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({request})});
        const data=await response.json().catch(()=>({})); if(!response.ok)throw new Error(data.error||'AI Wish is unavailable.');
        if(data.clarification){panel.textContent=data.clarification;return;}
        if(data.unsupported){panel.textContent=data.message||'This action is not supported.';return;}
        proposal=data;
        const labels={'profile.updateBio':'Update profile biography','profile.updateName':'Update profile name','profile.setVisibility':'Change profile visibility','settings.setAppearance':'Change appearance'};
        const detail=Object.values(data.args||{}).join(' · ');
        panel.innerHTML=`<div class="uxh-proposal-card"><span class="uxh-kicker">PROPOSED ACTION</span><b>${esc(labels[data.actionId]||'Account action')}</b><p>${esc(detail)}</p><small>No changes have been made yet. Confirm to run the allow-listed action.</small><div><button type="button" class="uxh-primary" id="uxhConfirmAction">Confirm action</button><button type="button" class="uxh-secondary" id="uxhCancelAction">Cancel</button></div></div>`;
        $('#uxhConfirmAction').onclick=async()=>{try{const result=await UX().ActionService.execute(proposal.actionId,proposal.args);panel.textContent=`Completed: ${result.label}.`;proposal=null;await loadProfile();notify('AI Wish completed the action','success');}catch(error){panel.textContent=error.message;notify(error.message,'error');}};
        $('#uxhCancelAction').onclick=()=>{proposal=null;panel.textContent='Action cancelled. No changes were made.';};
      } catch(error) { panel.textContent=error.message||'Could not understand that request.'; }
    });
  }
  function openHub() {
    loadProfile().then(()=>{activeTab='overview';render();modalOpen();}).catch(error=>notify(error.message||'Could not open account hub.','error'));
  }
  function init() {
    const modal=document.createElement('section'); modal.className='modal wide uxh-modal'; modal.id='universalHubModal'; modal.hidden=true; modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-labelledby','uxhTitle');
    modal.innerHTML=`<button class="modal-close" id="uxhClose" aria-label="Close account hub">×</button><div class="uxh-layout"><aside class="uxh-rail"><span class="uxh-kicker">ACCOUNT CENTRE</span><h2 id="uxhTitle">My account</h2><nav id="uxhTabs" aria-label="Account sections"></nav><div class="uxh-rail-foot">UniTrade · Account and communication services</div></aside><main class="uxh-main"><div id="uxhContent"></div></main></div>`;
    $('#modalRoot').append(modal);
    $('#uxhClose').onclick=modalClose;
    modal.addEventListener('click',e=>{const tab=e.target.closest('[data-uxh-tab]');if(tab)switchTab(tab.dataset.uxhTab);const goto=e.target.closest('[data-uxh-goto]');if(goto)switchTab(goto.dataset.uxhGoto);if(e.target.closest('[data-uxh-chat]')){modalClose();window.dispatchEvent(new CustomEvent('unitrade:open-chat-workspace'));}});
    window.addEventListener('unitrade:open-account-hub',openHub);
    window.addEventListener('unitrade:profile-updated',()=>{if(!$('#universalHubModal').hidden)loadProfile().then(render).catch(()=>{});});
    registerActions();
    if(window.unitradeAuth?.onAuthStateChanged) window.unitradeAuth.onAuthStateChanged(current=>{user=current;if(!current && !$('#universalHubModal').hidden)modalClose();else if(current) loadProfile().catch(error=>console.warn('Account preferences could not be loaded',error));});
    const params=new URLSearchParams(location.search); const sharedUid=params.get('profile');
    if(sharedUid) window.unitradeAuth?.onAuthStateChanged(async current=>{if(!current||!current.emailVerified){notify('Sign in with a verified UniTrade account to view this campus profile.');return;}window.dispatchEvent(new CustomEvent('unitrade:show-profile',{detail:{uid:sharedUid}}));});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
