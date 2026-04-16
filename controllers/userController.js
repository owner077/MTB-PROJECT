import User from "../models/User.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all users (staff)
 * @route   GET /api/users
 * @access  Private/Admin
 */
const getUsers = asyncHandler(async (req, res) => {
  const { role, department, isActive, search } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (role) filter.role = role;
  if (department) filter.department = department;
  if (isActive !== undefined) filter.isActive = isActive === "true";
  
  // Search by name or email
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { phone: { $regex: search, $options: "i" } },
    ];
  }
  
  const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
  
  res.json({
    success: true,
    count: users.length,
    data: users,
  });
});

/**
 * @desc    Get single user by ID
 * @route   GET /api/users/:id
 * @access  Private/Admin
 */
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password");
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  res.json({
    success: true,
    data: user,
  });
});

/**
 * @desc    Create a new user (staff)
 * @route   POST /api/users
 * @access  Private/Admin
 */
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role, department, address } = req.body;
  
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
    role: role || "receptionist",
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
        isActive: user.isActive,
      },
      message: "User created successfully",
    });
  } else {
    throw new ApiError(400, "Invalid user data");
  }
});

/**
 * @desc    Update user
 * @route   PUT /api/users/:id
 * @access  Private/Admin
 */
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  const { name, phone, role, department, address, isActive } = req.body;
  
  // Update fields
  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (role) user.role = role;
  if (department) user.department = department;
  if (address) user.address = address;
  if (isActive !== undefined) user.isActive = isActive;
  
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
      isActive: user.isActive,
    },
    message: "User updated successfully",
  });
});

/**
 * @desc    Delete user
 * @route   DELETE /api/users/:id
 * @access  Private/Admin
 */
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  // Prevent admin from deleting themselves
  if (user._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, "You cannot delete your own account");
  }
  
  await user.deleteOne();
  
  res.json({
    success: true,
    message: "User deleted successfully",
  });
});

/**
 * @desc    Get users by role
 * @route   GET /api/users/role/:role
 * @access  Private/Admin
 */
const getUsersByRole = asyncHandler(async (req, res) => {
  const { role } = req.params;
  
  const validRoles = ["admin", "doctor", "nurse", "pharmacist", "receptionist"];
  if (!validRoles.includes(role)) {
    throw new ApiError(400, "Invalid role specified");
  }
  
  const users = await User.find({ role, isActive: true })
    .select("name email phone department")
    .sort({ name: 1 });
  
  res.json({
    success: true,
    count: users.length,
    data: users,
  });
});

/**
 * @desc    Get doctors list (for appointments)
 * @route   GET /api/users/doctors
 * @access  Private
 */
const getDoctors = asyncHandler(async (req, res) => {
  const doctors = await User.find({ role: "doctor", isActive: true })
    .select("name email phone department")
    .sort({ name: 1 });
  
  res.json({
    success: true,
    count: doctors.length,
    data: doctors,
  });
});

/**
 * @desc    Get staff statistics
 * @route   GET /api/users/stats
 * @access  Private/Admin
 */
const getUserStats = asyncHandler(async (req, res) => {
  const totalStaff = await User.countDocuments();
  const totalDoctors = await User.countDocuments({ role: "doctor" });
  const totalNurses = await User.countDocuments({ role: "nurse" });
  const totalPharmacists = await User.countDocuments({ role: "pharmacist" });
  const totalReceptionists = await User.countDocuments({ role: "receptionist" });
  const totalAdmins = await User.countDocuments({ role: "admin" });
  const activeStaff = await User.countDocuments({ isActive: true });
  const inactiveStaff = await User.countDocuments({ isActive: false });
  
  res.json({
    success: true,
    data: {
      totalStaff,
      totalDoctors,
      totalNurses,
      totalPharmacists,
      totalReceptionists,
      totalAdmins,
      activeStaff,
      inactiveStaff,
    },
  });
});

/**
 * @desc    Toggle user active status (activate/deactivate)
 * @route   PUT /api/users/:id/toggle-status
 * @access  Private/Admin
 */
const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  // Prevent admin from deactivating themselves
  if (user._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, "You cannot deactivate your own account");
  }
  
  user.isActive = !user.isActive;
  await user.save();
  
  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      isActive: user.isActive,
    },
    message: `User ${user.isActive ? "activated" : "deactivated"} successfully`,
  });
});

/**
 * @desc    Update user password (by admin)
 * @route   PUT /api/users/:id/reset-password
 * @access  Private/Admin
 */
const resetUserPassword = asyncHandler(async (req, res) => {
  const { newPassword } = req.body;
  
  if (!newPassword || newPassword.length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters");
  }
  
  const user = await User.findById(req.params.id);
  
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  
  user.password = newPassword;
  await user.save();
  
  res.json({
    success: true,
    message: "Password reset successfully",
  });
});

export {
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
};