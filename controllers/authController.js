import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public (or Admin only - depends on requirements)
 */
const registerUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    phone,
    role,
    department,
    address,
  } = req.body;

  // Check if user already exists
  const userExists = await User.findOne({ email });
  if (userExists) {
    throw new ApiError(400, "User already exists with this email");
  }

  // Check if phone already exists
  const phoneExists = await User.findOne({ phone });
  if (phoneExists) {
    throw new ApiError(400, "Phone number already registered");
  }

  // Create user
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role || "receptionist", // Default role
    department: department || "",
    address: address || "",
  });

  if (user) {
    res.status(201).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        department: user.department,
        token: generateToken(user._id),
      },
      message: "User registered successfully",
    });
  } else {
    throw new ApiError(400, "Invalid user data");
  }
});

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Check if email and password are provided
  if (!email || !password) {
    throw new ApiError(400, "Please provide email and password");
  }

  // Find user by email
  const user = await User.findOne({ email });

  // Check if user exists and password matches
  if (user && (await user.matchPassword(password))) {
    // Check if account is active
    if (!user.isActive) {
      throw new ApiError(401, "Your account has been deactivated. Please contact admin.");
    }

    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        department: user.department,
        token: generateToken(user._id),
      },
      message: "Login successful",
    });
  } else {
    throw new ApiError(401, "Invalid email or password");
  }
});

/**
 * @desc    Get current logged in user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("-password");
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  res.json({
    success: true,
    data: user,
  });
});

/**
 * @desc    Update current user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
const updateCurrentUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const { name, phone, address, department, password } = req.body;

  // Update fields
  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (address) user.address = address;
  if (department) user.department = department;
  
  // Update password if provided
  if (password) {
    user.password = password;
  }

  await user.save();

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      department: user.department,
      address: user.address,
    },
    message: "Profile updated successfully",
  });
});

/**
 * @desc    Change password
 * @route   POST /api/auth/change-password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "Please provide current and new password");
  }

  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters");
  }

  const user = await User.findById(req.user._id);

  // Check current password
  if (!(await user.matchPassword(currentPassword))) {
    throw new ApiError(401, "Current password is incorrect");
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.json({
    success: true,
    message: "Password changed successfully",
  });
});

/**
 * @desc    Logout user (invalidate token - client side only)
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logoutUser = asyncHandler(async (req, res) => {
  // Since we're using JWT, logout is handled client-side
  // Client should remove the token from storage
  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

/**
 * @desc    Forgot password - send reset token (to be implemented with email)
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new ApiError(400, "Please provide email");
  }

  const user = await User.findOne({ email });

  if (!user) {
    // For security, don't reveal that user doesn't exist
    return res.json({
      success: true,
      message: "If that email exists, a password reset link has been sent",
    });
  }

  // TODO: Generate reset token and send email
  // This requires email service integration

  res.json({
    success: true,
    message: "Password reset link has been sent to your email",
  });
});

/**
 * @desc    Reset password (with token)
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    throw new ApiError(400, "Please provide token and new password");
  }

  // TODO: Verify reset token and update password
  // This requires storing reset tokens in database

  res.json({
    success: true,
    message: "Password reset successfully",
  });
});

export {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  changePassword,
  logoutUser,
  forgotPassword,
  resetPassword,
};