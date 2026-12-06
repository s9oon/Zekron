import OpenAI from "openai";
import { type Request, type Response } from "express";

export async function ask(req: Request, res: Response) {
  const key = req.get("X-LLM-Key");
  if (!key) {
    return res.status(401).json({ error: "missing X-LLM-Key header" });
  }

  const { model, question } = req.body ?? {};
  if (typeof model !== "string" || typeof question !== "string") {
    return res.status(400).json({ error: "body needs model and question" });
  }

  const openai = new OpenAI({ apiKey: key });

  try {
    const r = await openai.chat.completions.create({
      model,
      messages: [{ role: "user", content: question }],
    });
    res.json({ answer: r.choices[0]?.message.content ?? "" });
  } catch (err) {
    if (err instanceof OpenAI.APIError) {
      return res.status(err.status ?? 502).json({ error: err.message });
    }
    throw err;
  }
}
