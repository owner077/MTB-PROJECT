import express from "express";
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUsersByRole,
  getDoctors,
  getUserStats,
  toggleUserStatus,
  resetUserPassword,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All user routes require authentication and admin access
router.use(protect, adminOnly);

// User management routes
router.route("/")
  .get(getUsers)
  .post(createUser);

router.get("/stats", getUserStats);
router.get("/doctors", getDoctors);
router.get("/role/:role", getUsersByRole);

router.route("/:id")
  .get(getUserById)
  .put(updateUser)
  .delete(deleteUser);

router.put("/:id/toggle-status", toggleUserStatus);
router.put("/:id/reset-password", resetUserPassword);

export default router;