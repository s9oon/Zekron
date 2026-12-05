import { Router, type Request, type Response, type NextFunction } from 'express';

const router = Router();
export default router;

// will handle any request that ends in /events
// depends on where the router is "use()'d"
router.get('/hello', (req: Request, res: Response, next: NextFunction) => {
  console.log("Hello!");
  res.send("Hello!");
});
