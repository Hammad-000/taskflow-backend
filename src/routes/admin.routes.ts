
import { Router } from "express";

import authMiddleware from "../middleware/auth.middleware.js";
import adminMiddleware from "../middleware/admin.middleware.js";

import {
  getAdminDashboard,
  getAllUsers,
  updateUser,
  deleteUser,
  getAllProjects,
  updateAdminProject,
  deleteAdminProject,
  getAllTasks,
  updateAdminTask,
  deleteAdminTask,
} from "../controllers/admin.controller.js";

const router = Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/dashboard", getAdminDashboard);

router.get("/users", getAllUsers);
router.patch("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

router.get("/projects", getAllProjects);
router.patch("/projects/:id", updateAdminProject);
router.delete("/projects/:id", deleteAdminProject);

router.get("/tasks", getAllTasks);
router.patch("/tasks/:id", updateAdminTask);
router.delete("/tasks/:id", deleteAdminTask);

export default router;
