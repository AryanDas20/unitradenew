const { getFirebaseAdmin, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

const clean = (value, max) => String(value || '').trim().slice(0, max);

async function loadCampusMember(admin, uid, collegeKey) {
  const snap = await admin.firestore().collection('users').doc(uid).get();
  if (!snap.exists) throw Object.assign(new Error('One selected member does not have an active UniTrade profile.'), { statusCode: 400 });
  const data = snap.data() || {};
  if (data.emailVerified !== true || (collegeKey && data.collegeKey !== collegeKey) || !data.phone || !data.studentId) {
    throw Object.assign(new Error('All group members must have a completed, verified profile in the same campus.'), { statusCode: 403 });
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const admin = getFirebaseAdmin();
    const db = admin.firestore();
    const body = req.body || {};
    const action = String(body.action || '');
    const uid = user.uid;
    const myProfile = await loadCampusMember(admin, uid, null).catch(async error => {
      // Load the signed-in account first; the null college check is intentionally handled below.
      if (error.statusCode === 403 || error.statusCode === 400) throw error;
      throw error;
    });
    const collegeKey = String(myProfile.collegeKey || '');
    if (!collegeKey) return res.status(403).json({ error: 'Complete your campus profile before managing groups.' });

    if (action === 'create') {
      const name = clean(body.name, 80);
      const description = clean(body.description, 300);
      const requested = Array.isArray(body.memberUids) ? body.memberUids.map(String) : [];
      const members = [...new Set([uid, ...requested])];
      if (name.length < 2) return res.status(400).json({ error: 'Group name must contain at least two characters.' });
      if (members.length < 3) return res.status(400).json({ error: 'Select at least two other students to create a group.' });
      if (members.length > 20) return res.status(400).json({ error: 'A group can contain at most 20 members.' });
      const profiles = await Promise.all(members.map(memberUid => loadCampusMember(admin, memberUid, collegeKey)));
      const participantNames = {};
      members.forEach((memberUid, index) => { participantNames[memberUid] = clean(profiles[index].name, 80) || 'Student'; });
      const ref = db.collection('chats').doc();
      await ref.set({
        type: 'group', isGroup: true, groupName: name, description,
        participants: members, participantNames, admins: [uid], createdBy: uid,
        collegeKey, status: 'active', createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(), lastMessage: 'Group created'
      });
      return res.status(200).json({ ok: true, chatId: ref.id });
    }

    const chatId = clean(body.chatId, 128);
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(chatId)) return res.status(400).json({ error: 'Invalid group conversation.' });
    const ref = db.collection('chats').doc(chatId);

    if (action === 'add-member') {
      const memberUid = clean(body.memberUid, 128);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw Object.assign(new Error('Group not found.'), { statusCode: 404 });
        const group = snap.data();
        if (group.type !== 'group' || group.status !== 'active' || !(group.admins || []).includes(uid)) throw Object.assign(new Error('Only active group administrators can add members.'), { statusCode: 403 });
        const members = group.participants || [];
        if (!memberUid || members.includes(memberUid)) return;
        if (members.length >= 20) throw Object.assign(new Error('This group has reached the 20-member limit.'), { statusCode: 400 });
        const target = await loadCampusMember(admin, memberUid, group.collegeKey);
        tx.update(ref, {
          participants: [...members, memberUid],
          participantNames: { ...(group.participantNames || {}), [memberUid]: clean(target.name, 80) || 'Student' },
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'remove-member' || action === 'leave') {
      const targetUid = action === 'leave' ? uid : clean(body.memberUid, 128);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw Object.assign(new Error('Group not found.'), { statusCode: 404 });
        const group = snap.data();
        const admins = [...(group.admins || [])];
        const members = [...(group.participants || [])];
        if (group.type !== 'group' || group.status !== 'active' || !members.includes(uid)) throw Object.assign(new Error('You are not an active member of this group.'), { statusCode: 403 });
        if (action === 'remove-member' && !admins.includes(uid)) throw Object.assign(new Error('Only group administrators can remove members.'), { statusCode: 403 });
        if (!members.includes(targetUid)) return;
        if (targetUid === group.createdBy && action === 'remove-member') throw Object.assign(new Error('The group creator cannot be removed.'), { statusCode: 400 });
        const nextMembers = members.filter(member => member !== targetUid);
        const nextAdmins = admins.filter(adminUid => adminUid !== targetUid);
        if (!nextMembers.length) throw Object.assign(new Error('A group must have at least one member.'), { statusCode: 400 });
        if (!nextAdmins.length && nextMembers.length) nextAdmins.push(nextMembers[0]);
        const nextNames = { ...(group.participantNames || {}) };
        delete nextNames[targetUid];
        tx.update(ref, { participants: nextMembers, admins: nextAdmins, participantNames: nextNames, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'update') {
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw Object.assign(new Error('Group not found.'), { statusCode: 404 });
        const group = snap.data();
        if (group.type !== 'group' || group.status !== 'active' || !(group.admins || []).includes(uid)) throw Object.assign(new Error('Only active group administrators can edit group details.'), { statusCode: 403 });
        const name = clean(body.name, 80);
        const description = clean(body.description, 300);
        if (name.length < 2) throw Object.assign(new Error('Group name must contain at least two characters.'), { statusCode: 400 });
        tx.update(ref, { groupName: name, description, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unsupported group action.' });
  } catch (error) {
    return sendError(res, error);
  }
};
