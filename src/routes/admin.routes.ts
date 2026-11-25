
import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import adminMiddleware from "../middleware/admin.middleware.js";

const router = Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/test", (_req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to TaskFlow Admin Dashboard!",
  });
});

export default router;
