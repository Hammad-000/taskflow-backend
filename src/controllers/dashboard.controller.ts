
import type { Response } from "express";
import mongoose from "mongoose";

import Project from "../models/Project.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import type { AuthRequest } from "../middleware/auth.middleware.js";

export const getDashboardStats = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.userId || !mongoose.isValidObjectId(req.userId)) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await User.findById(req.userId).select("role");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    const isAdmin = user.role === "admin";
const projectFilter = {
  owner: new mongoose.Types.ObjectId(req.userId),
};

const taskFilter = {
  createdBy: new mongoose.Types.ObjectId(req.userId),
};



    const [
      totalProjects,
      totalTasks,
      completedTasks,
      recentProjects,
    ] = await Promise.all([
      Project.countDocuments(projectFilter),

      Task.countDocuments(taskFilter),

      Task.countDocuments({
        ...taskFilter,
        status: "done",
      }),

      Project.find(projectFilter)
        .sort({ createdAt: -1 })
        .limit(5)
        .select("name status createdAt"),
    ]);

    const teamMembers = isAdmin
      ? await User.countDocuments({ role: { $ne: "admin" } })
      : 0;

    return res.status(200).json({
      success: true,
      stats: {
        totalProjects,
        totalTasks,
        teamMembers,
        completedTasks,
      },
      recentProjects,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard stats",
    });
  }
};
