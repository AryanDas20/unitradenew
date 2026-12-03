const { requireFirebaseUser, sendError } = require('./_lib/storage-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    await requireFirebaseUser(req);
    const apiKey = process.env.AGENT37_API_KEY;
    const instanceId = process.env.AGENT37_INSTANCE_ID;
    const configuredUrl = process.env.AGENT37_INSTANCE_URL;
    if (!apiKey || (!instanceId && !configuredUrl)) return res.status(503).json({ error: 'AI Wish is not configured. Add the Agent37 environment variables in Vercel.' });
    const request = typeof req.body?.request === 'string' ? req.body.request.trim() : '';
    if (!request || request.length > 1000) return res.status(400).json({ error: 'Enter a request of up to 1,000 characters.' });
    const baseUrl = (configuredUrl || `https://${instanceId}.agent37.app`).replace(/\/+$/, '');
    if (!/^https:\/\/[a-zA-Z0-9.-]+$/.test(baseUrl)) return res.status(500).json({ error: 'AGENT37_INSTANCE_URL must be an HTTPS origin.' });
    const system = [
      'You are an intent parser for a safe website action assistant. Never execute actions and never suggest arbitrary code, database queries, URLs, API calls, account deletion or unsupported actions.',
      'Return ONLY one JSON object. Allowed actionId values: profile.updateBio, profile.updateName, profile.setVisibility, settings.setAppearance.',
      'Arguments: updateBio {bio:string}; updateName {name:string}; setVisibility {visibility:"campus"|"public"|"private"}; setAppearance {mode:"light"|"dark"|"system"}.',
      'If the request is missing required details, return {"clarification":"one short question"}. If unsupported or ambiguous, return {"unsupported":true,"message":"short reason"}.',
      'Do not invent values. Keep names to 100 characters and bios to 500 characters. Do not include markdown fences.'
    ].join(' ');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const upstream = await fetch(`${baseUrl}/v1/responses`, {
        method: 'POST', headers: { 'X-Agent37-Key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: `${system}\nUser request: ${request}` }), signal: controller.signal
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok || data.status === 'failed') return res.status(502).json({ error: 'Agent37 could not interpret this action. Try a more specific instruction.' });
      const raw = typeof data.output_text === 'string' ? data.output_text.trim() : '';
      let parsed;
      try { parsed = JSON.parse(raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); }
      catch { return res.status(502).json({ error: 'The AI returned an invalid action format. No changes were made.' }); }
      const allowed = new Set(['profile.updateBio','profile.updateName','profile.setVisibility','settings.setAppearance']);
      if (parsed?.clarification) return res.status(200).json({ clarification: String(parsed.clarification).slice(0,300) });
      if (parsed?.unsupported === true) return res.status(200).json({ unsupported:true, message:String(parsed.message || 'That action is not supported yet.').slice(0,300) });
      if (!allowed.has(parsed?.actionId) || !parsed.args || typeof parsed.args !== 'object' || Array.isArray(parsed.args)) return res.status(400).json({ error: 'That action is not available in the approved action list.' });
      // Whitelist each argument server-side before returning an execution proposal.
      const args = {};
      if (parsed.actionId === 'profile.updateBio') {
        if (typeof parsed.args.bio !== 'string' || parsed.args.bio.trim().length > 500) return res.status(400).json({ error: 'The requested biography is invalid.' });
        args.bio = parsed.args.bio.trim();
      } else if (parsed.actionId === 'profile.updateName') {
        if (typeof parsed.args.name !== 'string' || !parsed.args.name.trim() || parsed.args.name.trim().length > 100) return res.status(400).json({ error: 'The requested name is invalid.' });
        args.name = parsed.args.name.trim();
      } else if (parsed.actionId === 'profile.setVisibility') {
        if (!['campus','public','private'].includes(parsed.args.visibility)) return res.status(400).json({ error: 'The requested profile visibility is invalid.' });
        args.visibility = parsed.args.visibility;
      } else if (parsed.actionId === 'settings.setAppearance') {
        if (!['light','dark','system'].includes(parsed.args.mode)) return res.status(400).json({ error: 'The requested appearance mode is invalid.' });
        args.mode = parsed.args.mode;
      }
      return res.status(200).json({ actionId: parsed.actionId, args });
    } finally { clearTimeout(timer); }
  } catch (error) { return sendError(res, error); }
};
