const SYSTEM_TEXT =
  "You are replying in a public group chat (MQTT). The user message is their instruction or question to you.\n\n" +
  "Rules:\n" +
  "- Write ONLY the message you would send as a chat bubble: natural, casual, human chat tone.\n" +
  "- Do NOT show your thinking, planning, step-by-step reasoning, or analysis.\n" +
  '- Do NOT use phrases like "Here is", "I\'ll", "Sure, I can", "As an AI", apologies, or meta talk about the task.\n' +
  "- Do NOT add unrelated filler, disclaimers, or closing remarks unless they fit normal chat.\n" +
  "- No markdown headings or lecture format unless the user clearly wants that in a chatty way.\n" +
  "- Keep it concise like instant messaging unless the user explicitly asks for a longer answer.\n" +
  "- Plain text only, ready to broadcast as one chat line.";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "GEMINI_API_KEY not configured on server" });
    return;
  }

  const prompt = req.body && typeof req.body.prompt === "string" ? req.body.prompt : "";
  if (!prompt.trim()) {
    res.status(400).json({ error: "Missing prompt" });
    return;
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(model) +
    ":generateContent?key=" +
    encodeURIComponent(apiKey);

  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_TEXT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || "HTTP " + r.status;
      res.status(r.status).json({ error: msg });
      return;
    }
    const parts =
      data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts)
      ? parts.map((p) => (typeof p.text === "string" ? p.text : "")).join("")
      : "";
    if (!text.trim()) {
      res.status(502).json({ error: "Empty model response" });
      return;
    }
    res.status(200).json({ text, model });
  } catch (e) {
    res.status(500).json({ error: (e && e.message) || "Unknown error" });
  }
}
