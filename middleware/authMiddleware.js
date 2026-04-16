import jwt from "jsonwebtoken";
import User from "../models/User.js";

/**
 * Protect routes - requires user to be authenticated
 * This middleware checks if user has valid token
 */
const protect = async (req, res, next) => {
  let token;

  // Check if token exists in Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Get token from header (Bearer token)
      token = req.headers.authorization.split(" ")[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from database (exclude password)
      req.user = await User.findById(decoded.id).select("-password");

      if (!req.user) {
        res.status(401);
        throw new Error("User not found");
      }

      // Check if user is active
      if (!req.user.isActive) {
        res.status(401);
        throw new Error("Account is deactivated");
      }

      next();
    } catch (error) {
      console.error(error);
      res.status(401).json({
        message: "Not authorized, token failed",
        error: error.message,
      });
    }
  }

  if (!token) {
    res.status(401).json({
      message: "Not authorized, no token provided",
    });
  }
};

/**
 * Optional auth - doesn't require authentication but adds user if token exists
 */
const optionalAuth = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select("-password");
    } catch (error) {
      // Just continue without user
      req.user = null;
    }
  }

  next();
};

/**
 * Get user from token without throwing errors
 * Used for websockets or special cases
 */
const getUserFromToken = async (token) => {
  try {
    if (!token) return null;
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    return user;
  } catch (error) {
    return null;
  }
};

export { protect, optionalAuth, getUserFromToken };