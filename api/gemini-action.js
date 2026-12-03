const { requireFirebaseUser, sendError } = require("./_lib/storage-auth");

const ALLOWED = new Set([
  "profile.updateBio",
  "profile.updateName",
  "profile.setVisibility",
  "settings.setAppearance"
]);

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    await requireFirebaseUser(req);
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) return res.status(503).json({ error: "AI Wish needs GEMINI_API_KEY in Vercel environment variables." });

    const request = typeof req.body?.request === "string" ? req.body.request.trim() : "";
    if (!request || request.length > 1000) return res.status(400).json({ error: "Enter a request of up to 1,000 characters." });

    const model = (process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 30000 } });
    const response = await ai.models.generateContent({
      model,
      contents: request,
      config: {
        systemInstruction: [
          "You are UniTrade AI Wish, a safe intent parser powered by Google Gemini.",
          "You do not execute actions. Return exactly one JSON object and no markdown.",
          "Allowed actionId values and exact arguments:",
          'profile.updateBio => {"bio":"string"}',
          'profile.updateName => {"name":"string"}',
          'profile.setVisibility => {"visibility":"campus"|"public"|"private"}',
          'settings.setAppearance => {"mode":"light"|"dark"|"system"}',
          'If details are missing return {"clarification":"one short question"}.',
          'If unsupported or ambiguous return {"unsupported":true,"message":"short reason"}.',
          "Never propose arbitrary code, database queries, URLs, API calls, account deletion or any action outside the allow-list.",
          "Do not invent values. Name max 100 characters; bio max 500 characters."
        ].join(" "),
        maxOutputTokens: 300,
        responseMimeType: "application/json"
      }
    });

    const raw = typeof response.text === "string" ? response.text.trim() : "";
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { return res.status(502).json({ error: "Gemini returned an invalid action format. No changes were made." }); }

    if (parsed?.clarification) return res.status(200).json({ clarification: String(parsed.clarification).slice(0, 300) });
    if (parsed?.unsupported === true) return res.status(200).json({ unsupported: true, message: String(parsed.message || "That action is not supported yet.").slice(0, 300) });
    if (!ALLOWED.has(parsed?.actionId) || !parsed.args || typeof parsed.args !== "object" || Array.isArray(parsed.args)) {
      return res.status(400).json({ error: "That action is not available in the approved action list." });
    }

    const args = {};
    if (parsed.actionId === "profile.updateBio") {
      if (typeof parsed.args.bio !== "string" || parsed.args.bio.trim().length > 500) return res.status(400).json({ error: "The requested biography is invalid." });
      args.bio = parsed.args.bio.trim();
    } else if (parsed.actionId === "profile.updateName") {
      if (typeof parsed.args.name !== "string" || !parsed.args.name.trim() || parsed.args.name.trim().length > 100) return res.status(400).json({ error: "The requested name is invalid." });
      args.name = parsed.args.name.trim();
    } else if (parsed.actionId === "profile.setVisibility") {
      if (!["campus", "public", "private"].includes(parsed.args.visibility)) return res.status(400).json({ error: "The requested profile visibility is invalid." });
      args.visibility = parsed.args.visibility;
    } else if (parsed.actionId === "settings.setAppearance") {
      if (!["light", "dark", "system"].includes(parsed.args.mode)) return res.status(400).json({ error: "The requested appearance mode is invalid." });
      args.mode = parsed.args.mode;
    }

    return res.status(200).json({ provider: "Google Gemini", model, actionId: parsed.actionId, args });
  } catch (error) {
    if (error?.status === 429) return res.status(429).json({ error: "Gemini usage limit reached. Try again later." });
    if (error?.name === "AbortError") return res.status(504).json({ error: "Gemini took too long to interpret this request." });
    return sendError(res, error);
  }
};
