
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
        message: "Authentication required.",
      });
    }

    const userId = new mongoose.Types.ObjectId(req.userId);

    const user = await User.findById(userId).select("role");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Please use the Admin Dashboard API.",
      });
    }

    const projectFilter = {
      $or: [
        { owner: userId },
        { members: userId },
      ],
    };

    const projects = await Project.find(projectFilter)
      .select("_id members")
      .lean();

    const projectIds = projects.map((project) => project._id);

    const taskFilter = {
      $or: [
        { createdBy: userId },
        { assigneeId: userId },
        { projectId: { $in: projectIds } },
      ],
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

    // Count unique members across accessible projects
    const memberIds = new Set<string>();

    for (const project of projects) {
      for (const memberId of project.members) {
        const id = memberId.toString();

        if (id !== req.userId) {
          memberIds.add(id);
        }
      }
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalProjects,
        totalTasks,
        teamMembers: memberIds.size,
        completedTasks,
      },
      recentProjects,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics.",
    });
  }
};
