import { Router, type Request, type Response } from 'express';
import type { ClipRequest } from './types.ts';
import { parseClipFilter } from './filters.ts';

export const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

// Contruct a ClipReqeust from the URL query
router.get('/api/clip', (req, res) => {
  const parsed = parseClipFilter(req.query);

  // Returns 400 if the query doesn't parse correctly
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.message });
    return;
  }

  const request: ClipRequest = { ...parsed.filter, seconds: parsed.seconds };

  console.log(request);
  res.json(request);
});
