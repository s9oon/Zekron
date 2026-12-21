import { Router } from "express";
import { ask } from "./ask.js";
const router = Router();
export default router;
router.get("/hello", (req, res) => {
    res.send("Hello World!");
});
router.post("/ask", ask);
//# sourceMappingURL=router.js.map