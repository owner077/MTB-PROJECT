import express from "express";
import {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  changePassword,
  logoutUser,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes (ntisaba authentication)
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

// Private routes (zisaba authentication)
router.get("/profile", protect, getCurrentUser);
router.put("/profile", protect, updateCurrentUser);
router.post("/change-password", protect, changePassword);
router.post("/logout", protect, logoutUser);

export default router;