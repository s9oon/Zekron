import OpenAI from "openai";
import { type Request, type Response, type NextFunction } from "express";

export async function ask(req: Request, res: Response, next: NextFunction) {
  // Created here (not at the top) so the server can still start without OPENAI_API_KEY set
  const openai = new OpenAI(); // reads OPENAI_API_KEY from .env automatically
  const r = await openai.responses.create({
      model: "gpt-4o-mini",
      input: req.body.question,
    });
    res.json({ answer: r.output_text });
}
