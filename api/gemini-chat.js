const SYSTEM_INSTRUCTIONS = [
  "You are UniTrade AI, powered by Google Gemini.",
  "UniTrade is a campus-first circular marketplace where students can discover and list pre-owned items, create looking-for requests, arrange swaps, browse campus services and communicate with other students.",
  "Help users understand the app, write better listings, make safer buying/renting decisions, draft messages and think through sustainable reuse.",
  "You do not have access to live listings, private profiles, payments, transaction status or hidden Firestore records. Never pretend that you searched live inventory or verified a user.",
  "Do not request passwords, OTPs, payment PINs or sensitive financial information. For account changes, direct users to AI Wish; never claim to have changed account data.",
  "Be concise, friendly, practical and transparent. If the question depends on live marketplace data, explain that the user should search the Marketplace directly."
].join(" ");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "Google Gemini is not configured. Add GEMINI_API_KEY in Vercel → Settings → Environment Variables, then redeploy."
    });
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) return res.status(400).json({ error: "Please enter a message." });
  if (message.length > 2000) return res.status(413).json({ error: "Messages must be 2,000 characters or fewer." });

  const model = (process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 30000 } });
    const response = await ai.models.generateContent({
      model,
      contents: message,
      config: {
        systemInstruction: SYSTEM_INSTRUCTIONS,
        maxOutputTokens: 900,
      }
    });
    const reply = typeof response.text === "string" ? response.text.trim() : "";
    if (!reply) return res.status(502).json({ error: "Gemini returned an empty response. Please try again." });
    return res.status(200).json({ success: true, provider: "Google Gemini", model, reply: reply.slice(0, 12000) });
  } catch (error) {
    console.error("Gemini chat error:", error?.message || "unknown");
    const status = Number(error?.status || error?.code);
    if (status === 400 || status === 401 || status === 403) {
      return res.status(502).json({ error: "Google Gemini rejected the request. Check the API key, enabled API and model access in Google AI Studio." });
    }
    if (status === 429) return res.status(429).json({ error: "Gemini usage limit reached. Check your AI Studio quota and try again later." });
    return res.status(502).json({ error: "Could not connect to Google Gemini. Please try again later." });
  }
};
