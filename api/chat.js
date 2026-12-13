// Vercel serverless function: OpenAI Responses API
// Required Vercel environment variables: OPENAI_API_KEY and APP_PASSWORD.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const expectedPassword = process.env.APP_PASSWORD;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!expectedPassword || !apiKey) {
    return res.status(503).json({ error: "Sunucu ayarları tamamlanmamış. Vercel ortam değişkenlerini kontrol edin." });
  }

  const suppliedPassword = req.headers["x-app-password"];
  if (typeof suppliedPassword !== "string" || suppliedPassword.length > 256 || suppliedPassword !== expectedPassword) {
    return res.status(401).json({ error: "Erişim şifresi hatalı." });
  }

  const message = req.body && req.body.message;
  if (typeof message !== "string" || !message.trim() || message.length > 8000) {
    return res.status(400).json({ error: "Mesaj boş olamaz ve 8.000 karakteri aşamaz." });
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.2-astra",
        instructions: "Sen DEMİRKUŞ AI adlı kişisel asistansın. Türkçe, açık, doğru ve yardımcı cevap ver. Bilmediğin konularda uydurma. Kullanıcının açık onayı olmadan dış dünyada işlem yaptığını iddia etme.",
        input: message.trim(),
        store: false,
        max_output_tokens: 1200
      })
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      console.error("OpenAI API error:", upstream.status, data && data.error && data.error.type);
      return res.status(502).json({ error: "Yapay zekâ servisine şu anda ulaşılamıyor. API ayarlarını ve kullanım limitlerini kontrol edin." });
    }

    const answer = (data.output || [])
      .filter(item => item.type === "message")
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n")
      .trim();

    if (!answer) return res.status(502).json({ error: "Yapay zekâ boş yanıt döndürdü. Tekrar deneyin." });
    return res.status(200).json({ answer });
  } catch (error) {
    console.error("Chat function error:", error && error.message);
    return res.status(500).json({ error: "Sunucuda beklenmeyen bir hata oluştu." });
  }
}
