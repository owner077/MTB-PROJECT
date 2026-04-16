import LabResult from "../models/LabResult.js";
import Patient from "../models/Patient.js";
import User from "../models/User.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all lab results
 * @route   GET /api/lab
 * @access  Private
 */
const getLabResults = asyncHandler(async (req, res) => {
  const { 
    status, 
    testCategory, 
    interpretation,
    urgency,
    patientId,
    page = 1, 
    limit = 20 
  } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (status) filter.status = status;
  if (testCategory) filter.testCategory = testCategory;
  if (interpretation) filter.interpretation = interpretation;
  if (urgency) filter.urgency = urgency;
  if (patientId) filter.patientId = patientId;
  
  // Role-based filtering
  if (req.user.role === "doctor") {
    // Doctors see results they requested
    filter.doctorId = req.user._id;
  } else if (req.user.role === "lab_technician") {
    // Lab technicians see results they processed
    filter.labTechnicianId = req.user._id;
  }
  
  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const labResults = await LabResult.find(filter)
    .populate("patientId", "firstName lastName patientId phone")
    .populate("doctorId", "name email")
    .populate("labTechnicianId", "name email")
    .populate("verifiedBy", "name")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));
  
  const total = await LabResult.countDocuments(filter);
  
  res.json({
    success: true,
    count: labResults.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    data: labResults,
  });
});

/**
 * @desc    Get single lab result by ID
 * @route   GET /api/lab/:id
 * @access  Private
 */
const getLabResultById = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id)
    .populate("patientId", "firstName lastName patientId phone dateOfBirth")
    .populate("doctorId", "name email department")
    .populate("labTechnicianId", "name email")
    .populate("verifiedBy", "name email")
    .populate("createdBy", "name");
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  // Check access permission
  if (req.user.role !== "admin" && 
      req.user.role !== "doctor" &&
      labResult.doctorId._id.toString() !== req.user._id.toString() &&
      labResult.labTechnicianId._id.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "Access denied. You don't have permission to view this result");
  }
  
  res.json({
    success: true,
    data: labResult,
  });
});

/**
 * @desc    Get lab results by patient
 * @route   GET /api/lab/patient/:patientId
 * @access  Private
 */
const getLabResultsByPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const labResults = await LabResult.find({ patientId })
    .populate("doctorId", "name")
    .populate("labTechnicianId", "name")
    .sort({ createdAt: -1 });
  
  res.json({
    success: true,
    count: labResults.length,
    data: labResults,
  });
});

/**
 * @desc    Create a new lab test request
 * @route   POST /api/lab
 * @access  Private (Doctor only)
 */
const createLabResult = asyncHandler(async (req, res) => {
  const {
    patientId,
    testName,
    testCategory,
    sampleType,
    sampleCollectionDate,
    urgency,
    notes,
  } = req.body;
  
  // Check if patient exists
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  // Create lab result request
  const labResult = await LabResult.create({
    patientId,
    doctorId: req.user._id,
    labTechnicianId: req.user._id, // Will be updated when processed
    testName,
    testCategory,
    sampleType,
    sampleCollectionDate: sampleCollectionDate || new Date(),
    urgency: urgency || "routine",
    notes: notes || "",
    status: "pending",
    createdBy: req.user._id,
  });
  
  res.status(201).json({
    success: true,
    data: labResult,
    message: "Lab test request created successfully",
  });
});

/**
 * @desc    Update lab test with results (Lab Technician)
 * @route   PUT /api/lab/:id/results
 * @access  Private (Lab Technician only)
 */
const addLabResults = asyncHandler(async (req, res) => {
  const { results, interpretation, notes } = req.body;
  
  if (!results) {
    throw new ApiError(400, "Test results are required");
  }
  
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  if (labResult.status === "completed" || labResult.status === "verified") {
    throw new ApiError(400, "Results have already been added to this test");
  }
  
  labResult.results = results;
  labResult.interpretation = interpretation || "normal";
  labResult.notes = notes || labResult.notes;
  labResult.labTechnicianId = req.user._id;
  labResult.resultDate = new Date();
  labResult.status = "completed";
  
  // Check if results are abnormal
  labResult.checkAbnormal();
  
  await labResult.save();
  
  res.json({
    success: true,
    data: labResult,
    message: "Lab results added successfully",
  });
});

/**
 * @desc    Verify lab results (Senior Lab Tech or Doctor)
 * @route   PUT /api/lab/:id/verify
 * @access  Private (Admin or Senior Lab Tech)
 */
const verifyLabResult = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  if (labResult.status !== "completed") {
    throw new ApiError(400, "Cannot verify results that are not completed");
  }
  
  await labResult.verify(req.user._id);
  
  res.json({
    success: true,
    data: labResult,
    message: "Lab results verified successfully",
  });
});

/**
 * @desc    Mark lab test as critical (emergency)
 * @route   PUT /api/lab/:id/critical
 * @access  Private (Doctor or Lab Technician)
 */
const markAsCritical = asyncHandler(async (req, res) => {
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  await labResult.markAsCritical();
  
  res.json({
    success: true,
    data: labResult,
    message: "Lab results marked as critical. Immediate attention required!",
  });
});

/**
 * @desc    Add attachment to lab result (X-ray, PDF, etc.)
 * @route   POST /api/lab/:id/attachments
 * @access  Private
 */
const addAttachment = asyncHandler(async (req, res) => {
  const { fileName, fileUrl, fileType } = req.body;
  
  if (!fileName || !fileUrl) {
    throw new ApiError(400, "File name and URL are required");
  }
  
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  await labResult.addAttachment(fileName, fileUrl, fileType);
  
  res.json({
    success: true,
    data: labResult,
    message: "Attachment added successfully",
  });
});

/**
 * @desc    Add doctor comments to lab result
 * @route   PUT /api/lab/:id/comments
 * @access  Private (Doctor only)
 */
const addDoctorComments = asyncHandler(async (req, res) => {
  const { comments } = req.body;
  
  if (!comments) {
    throw new ApiError(400, "Comments are required");
  }
  
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  // Only the requesting doctor or admin can add comments
  if (labResult.doctorId.toString() !== req.user._id.toString() && 
      req.user.role !== "admin") {
    throw new ApiError(403, "Only the requesting doctor can add comments");
  }
  
  await labResult.addDoctorComments(comments);
  
  res.json({
    success: true,
    data: labResult,
    message: "Doctor comments added",
  });
});

/**
 * @desc    Cancel lab test request
 * @route   PUT /api/lab/:id/cancel
 * @access  Private (Doctor or Admin)
 */
const cancelLabTest = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  
  const labResult = await LabResult.findById(req.params.id);
  
  if (!labResult) {
    throw new ApiError(404, "Lab result not found");
  }
  
  if (labResult.status === "completed" || labResult.status === "verified") {
    throw new ApiError(400, "Cannot cancel completed or verified tests");
  }
  
  labResult.status = "cancelled";
  labResult.notes = reason || "Cancelled by doctor";
  await labResult.save();
  
  res.json({
    success: true,
    message: "Lab test cancelled successfully",
  });
});

/**
 * @desc    Get lab statistics
 * @route   GET /api/lab/stats
 * @access  Private/Admin
 */
const getLabStats = asyncHandler(async (req, res) => {
  const totalTests = await LabResult.countDocuments();
  const pendingTests = await LabResult.countDocuments({ status: "pending" });
  const inProgressTests = await LabResult.countDocuments({ status: "in_progress" });
  const completedTests = await LabResult.countDocuments({ status: "completed" });
  const verifiedTests = await LabResult.countDocuments({ status: "verified" });
  const cancelledTests = await LabResult.countDocuments({ status: "cancelled" });
  
  // Abnormal results
  const abnormalResults = await LabResult.countDocuments({ isAbnormal: true });
  const criticalResults = await LabResult.countDocuments({ interpretation: "critical" });
  
  // By category
  const categories = {};
  const allResults = await LabResult.find();
  for (const result of allResults) {
    if (!categories[result.testCategory]) {
      categories[result.testCategory] = 0;
    }
    categories[result.testCategory]++;
  }
  
  // By urgency
  const routineTests = await LabResult.countDocuments({ urgency: "routine" });
  const urgentTests = await LabResult.countDocuments({ urgency: "urgent" });
  const statTests = await LabResult.countDocuments({ urgency: "stat" });
  const criticalTests = await LabResult.countDocuments({ urgency: "critical" });
  
  res.json({
    success: true,
    data: {
      totalTests,
      pendingTests,
      inProgressTests,
      completedTests,
      verifiedTests,
      cancelledTests,
      abnormalResults,
      criticalResults,
      categories,
      urgency: {
        routine: routineTests,
        urgent: urgentTests,
        stat: statTests,
        critical: criticalTests,
      },
    },
  });
});

/**
 * @desc    Get pending lab tests (for lab technicians)
 * @route   GET /api/lab/pending
 * @access  Private (Lab Technician)
 */
const getPendingTests = asyncHandler(async (req, res) => {
  const pendingTests = await LabResult.find({ 
    status: "pending",
    $or: [
      { urgency: { $in: ["stat", "critical"] } },
      { urgency: "urgent" }
    ]
  })
    .sort({ urgency: -1, createdAt: 1 })
    .populate("patientId", "firstName lastName patientId")
    .populate("doctorId", "name");
  
  const routinePending = await LabResult.find({ 
    status: "pending", 
    urgency: "routine" 
  }).populate("patientId", "firstName lastName patientId");
  
  res.json({
    success: true,
    urgentCount: pendingTests.length,
    routineCount: routinePending.length,
    urgent: pendingTests,
    routine: routinePending,
  });
});

/**
 * @desc    Get abnormal results requiring follow-up
 * @route   GET /api/lab/abnormal
 * @access  Private (Doctor)
 */
const getAbnormalResults = asyncHandler(async (req, res) => {
  const abnormalResults = await LabResult.find({ 
    isAbnormal: true,
    requiresFollowUp: true,
    status: "verified"
  })
    .populate("patientId", "firstName lastName patientId phone")
    .populate("doctorId", "name")
    .sort({ createdAt: -1 });
  
  res.json({
    success: true,
    count: abnormalResults.length,
    data: abnormalResults,
  });
});

export {
  getLabResults,
  getLabResultById,
  getLabResultsByPatient,
  createLabResult,
  addLabResults,
  verifyLabResult,
  markAsCritical,
  addAttachment,
  addDoctorComments,
  cancelLabTest,
  getLabStats,
  getPendingTests,
  getAbnormalResults,
};