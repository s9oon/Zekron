import { type Request, type Response, type NextFunction } from "express";
export declare function ask(req: Request, res: Response, next: NextFunction): Promise<void>;
