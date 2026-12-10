
import type { Request, Response } from "express";
import mongoose from "mongoose";

import User from "../models/User.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

interface AdminRequest extends Request {
  userId?: string;
}

// ==========================================
// PAGINATION
// ==========================================

const getPagination = (req: Request) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

// ==========================================
// ACTIVE / DELETED FILTER
// ==========================================

const activeFilter = (req: Request): any => {
  return req.query.includeDeleted === "true"
    ? {}
    : { isDeleted: { $ne: true } };
};

// ==========================================
// HELPERS
// ==========================================

const validId = (id: unknown): id is string =>
  typeof id === "string" && mongoose.isValidObjectId(id);

const getAdminId = (req: Request) =>
  (req as AdminRequest).userId;

// ==========================================
// ADMIN DASHBOARD
// ==========================================

console.log("Step 2: Running dashboard queries");


export const getAdminDashboard = async (req: Request, res: Response) => {
  console.log("ADMIN DASHBOARD API HIT");

  try {
    console.log("Step 1: Dashboard started");

    const active = activeFilter(req);

    console.log("Step2: Running dashboard queries");

    const [
      totalUsers,
      totalProjects,
      totalTasks,
      completedTasks,
      activeProjects,
      recentProjects,
    ] = await Promise.all([
      User.countDocuments({ ...active, role: { $ne: "admin" } }),
      Project.countDocuments(active),
      Task.countDocuments(active),
      Task.countDocuments({ ...active, status: "done" }),
      Project.countDocuments({ ...active, status: "active" }),
      Project.find(active)
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("owner", "name email")
        .select("name status createdAt owner"),
    ]);

    console.log("Step 3: All dashboard queries completed");

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalProjects,
        totalTasks,
        completedTasks,
        activeProjects,
      },
      recentProjects,
    });
  } catch (error) {
    console.error("ADMIN DASHBOARD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

console.log("ADMIN DASHBOARD API HIT");

// ==========================================
// GET ALL USERS
// ==========================================

export const getAllUsers = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = getPagination(req);

    const filter: any = {
      ...activeFilter(req),
      role: { $ne: "admin" },
    };

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get All Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users.",
    });
  }
};

// ==========================================
// UPDATE USER
// ==========================================

export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const allowedFields = ["name", "email"];
    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (
          typeof req.body[field] !== "string" ||
          !req.body[field].trim()
        ) {
          return res.status(400).json({
            success: false,
            message: `Invalid ${field}.`,
          });
        }

        updates[field] = req.body[field].trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided.",
      });
    }

    if (
      typeof updates.name === "string" &&
      (updates.name.length < 2 || updates.name.length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 100 characters.",
      });
    }

    if (typeof updates.email === "string") {
      const normalizedEmail = updates.email.toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address.",
        });
      }

      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email is already registered.",
        });
      }

      updates.email = normalizedEmail;
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        role: { $ne: "admin" },
        isDeleted: { $ne: true },
      },
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Update User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user.",
    });
  }
};

// ==========================================
// DELETE USER (SOFT DELETE)
// ==========================================

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    if (getAdminId(req) === id) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete your own admin account.",
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        role: { $ne: "admin" },
        isDeleted: { $ne: true },
      },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    console.error("Delete User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete user.",
    });
  }
};

// ==========================================
// GET ALL PROJECTS
// ==========================================

export const getAllProjects = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = getPagination(req);
    const filter: any = activeFilter(req);

    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate("owner", "name email")
        .populate("members", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Project.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      projects,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get All Projects Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch projects.",
    });
  }
};

// ==========================================
// UPDATE PROJECT
// ==========================================

export const updateAdminProject = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const allowedFields = ["name", "description", "status"];
    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided.",
      });
    }

    // Project name validation
    if (typeof updates.name === "string") {
      const projectName = updates.name.trim();

      if (projectName.length < 3 || projectName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Project name must be between 3 and 100 characters.",
        });
      }

      updates.name = projectName;
    } else if (updates.name !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Invalid project name.",
      });
    }

    // Project status validation
    const validStatuses = ["active", "completed", "on_hold"];

    if (
      updates.status !== undefined &&
      (typeof updates.status !== "string" ||
        !validStatuses.includes(updates.status))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid project status.",
      });
    }

    // Description validation
    if (
      updates.description !== undefined &&
      (typeof updates.description !== "string" ||
        updates.description.trim().length > 1000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid description. Maximum 1000 characters allowed.",
      });
    }

    if (typeof updates.description === "string") {
      updates.description = updates.description.trim();
    }

    const project = await Project.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate("owner", "name email")
      .populate("members", "name email");

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully.",
      project,
    });
  } catch (error) {
    console.error("Update Admin Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update project.",
    });
  }
};

// ==========================================
// DELETE PROJECT (SOFT DELETE)
// ==========================================

export const deleteAdminProject = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = await Project.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    await Task.updateMany(
      {
        projectId: project._id,
        isDeleted: { $ne: true },
      },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Project and its tasks deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Admin Project Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete project.",
    });
  }
};

// ==========================================
// GET ALL TASKS
// ==========================================

export const getAllTasks = async (req: Request, res: Response) => {
  try {
    const { page, limit, skip } = getPagination(req);
    const filter: any = activeFilter(req);

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate("projectId", "name status")
        .populate("assigneeId", "name email")
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Task.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      tasks,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get All Tasks Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks.",
    });
  }
};

// ==========================================
// UPDATE TASK
// ==========================================

export const updateAdminTask = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "priority",
      "status",
      "dueDate",
    ];

    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided.",
      });
    }

    // Task title validation
    if (typeof updates.title === "string") {
      const taskTitle = updates.title.trim();

      if (taskTitle.length < 3 || taskTitle.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Task title must be between 3 and 100 characters.",
        });
      }

      updates.title = taskTitle;
    } else if (updates.title !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Invalid task title.",
      });
    }

    // Priority validation
    const validPriorities = ["low", "medium", "high", "urgent"];

    if (
      updates.priority !== undefined &&
      (typeof updates.priority !== "string" ||
        !validPriorities.includes(updates.priority))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task priority.",
      });
    }

    // Status validation
    const validStatuses = ["todo", "in_progress", "review", "done"];

    if (
      updates.status !== undefined &&
      (typeof updates.status !== "string" ||
        !validStatuses.includes(updates.status))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task status.",
      });
    }

    // Description validation
    if (
      updates.description !== undefined &&
      (typeof updates.description !== "string" ||
        updates.description.trim().length > 1000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task description. Maximum 1000 characters allowed.",
      });
    }

    if (typeof updates.description === "string") {
      updates.description = updates.description.trim();
    }

    // Due date validation
    if (updates.dueDate !== undefined) {
      if (
        typeof updates.dueDate !== "string" ||
        updates.dueDate.trim() === "" ||
        Number.isNaN(Date.parse(updates.dueDate))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid task due date.",
        });
      }

      updates.dueDate = new Date(updates.dueDate);
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate("projectId", "name status")
      .populate("assigneeId", "name email")
      .populate("createdBy", "name email");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task updated successfully.",
      task,
    });
  } catch (error) {
    console.error("Update Admin Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update task.",
    });
  }
};

// ==========================================
// DELETE TASK (SOFT DELETE)
// ==========================================

export const deleteAdminTask = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID.",
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Admin Task Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete task.",
    });
  }
};
