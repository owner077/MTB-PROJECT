import Patient from "../models/Patient.js";
import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import LabResult from "../models/LabResult.js";
import Billing from "../models/Billing.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all patients
 * @route   GET /api/patients
 * @access  Private (Admin, Doctor, Nurse, Receptionist)
 */
const getPatients = asyncHandler(async (req, res) => {
  const { status, gender, search, page = 1, limit = 10 } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (status) filter.status = status;
  if (gender) filter.gender = gender;
  
  // Search by name, patientId, phone
  if (search) {
    filter.$or = [
      { firstName: { $regex: search, $options: "i" } },
      { lastName: { $regex: search, $options: "i" } },
      { patientId: { $regex: search, $options: "i" } },
      { phone: { $regex: search, $options: "i" } },
    ];
  }
  
  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const patients = await Patient.find(filter)
    .populate("registeredBy", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));
  
  const total = await Patient.countDocuments(filter);
  
  res.json({
    success: true,
    count: patients.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    data: patients,
  });
});

/**
 * @desc    Get single patient by ID
 * @route   GET /api/patients/:id
 * @access  Private
 */
const getPatientById = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id)
    .populate("registeredBy", "name email role");
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  res.json({
    success: true,
    data: patient,
  });
});

/**
 * @desc    Get patient by patient ID (MTB20260001)
 * @route   GET /api/patients/pid/:patientId
 * @access  Private
 */
const getPatientByPatientId = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ patientId: req.params.patientId })
    .populate("registeredBy", "name email");
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  res.json({
    success: true,
    data: patient,
  });
});

/**
 * @desc    Create a new patient
 * @route   POST /api/patients
 * @access  Private (Admin, Doctor, Nurse, Receptionist)
 */
const createPatient = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    dateOfBirth,
    gender,
    phone,
    email,
    address,
    emergencyContact,
    bloodGroup,
    allergies,
    chronicDiseases,
    medicalHistory,
    insuranceProvider,
    insuranceNumber,
  } = req.body;
  
  // Check if phone already exists
  const phoneExists = await Patient.findOne({ phone });
  if (phoneExists) {
    throw new ApiError(400, "Phone number already registered");
  }
  
  // Check if email already exists (if provided)
  if (email) {
    const emailExists = await Patient.findOne({ email });
    if (emailExists) {
      throw new ApiError(400, "Email already registered");
    }
  }
  
  // Create patient
  const patient = await Patient.create({
    firstName,
    lastName,
    dateOfBirth,
    gender,
    phone,
    email: email || "",
    address: address || {},
    emergencyContact: emergencyContact || {},
    bloodGroup: bloodGroup || "unknown",
    allergies: allergies || [],
    chronicDiseases: chronicDiseases || [],
    medicalHistory: medicalHistory || "",
    insuranceProvider: insuranceProvider || "",
    insuranceNumber: insuranceNumber || "",
    registeredBy: req.user._id,
    status: "active",
  });
  
  if (patient) {
    res.status(201).json({
      success: true,
      data: patient,
      message: "Patient registered successfully",
    });
  } else {
    throw new ApiError(400, "Invalid patient data");
  }
});

/**
 * @desc    Update patient
 * @route   PUT /api/patients/:id
 * @access  Private
 */
const updatePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const {
    firstName,
    lastName,
    dateOfBirth,
    gender,
    phone,
    email,
    address,
    emergencyContact,
    bloodGroup,
    allergies,
    chronicDiseases,
    medicalHistory,
    insuranceProvider,
    insuranceNumber,
    status,
  } = req.body;
  
  // Update fields
  if (firstName) patient.firstName = firstName;
  if (lastName) patient.lastName = lastName;
  if (dateOfBirth) patient.dateOfBirth = dateOfBirth;
  if (gender) patient.gender = gender;
  if (phone) patient.phone = phone;
  if (email) patient.email = email;
  if (address) patient.address = address;
  if (emergencyContact) patient.emergencyContact = emergencyContact;
  if (bloodGroup) patient.bloodGroup = bloodGroup;
  if (allergies) patient.allergies = allergies;
  if (chronicDiseases) patient.chronicDiseases = chronicDiseases;
  if (medicalHistory) patient.medicalHistory = medicalHistory;
  if (insuranceProvider) patient.insuranceProvider = insuranceProvider;
  if (insuranceNumber) patient.insuranceNumber = insuranceNumber;
  if (status) patient.status = status;
  
  patient.lastVisit = new Date();
  
  await patient.save();
  
  res.json({
    success: true,
    data: patient,
    message: "Patient updated successfully",
  });
});

/**
 * @desc    Delete patient (soft delete - deactivate)
 * @route   DELETE /api/patients/:id
 * @access  Private/Admin
 */
const deletePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  // Soft delete - just deactivate
  patient.status = "inactive";
  await patient.save();
  
  res.json({
    success: true,
    message: "Patient deactivated successfully",
  });
});

/**
 * @desc    Get patient appointments
 * @route   GET /api/patients/:id/appointments
 * @access  Private
 */
const getPatientAppointments = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const appointments = await Appointment.find({ patientId: req.params.id })
    .populate("doctorId", "name email department")
    .populate("serviceId", "name price")
    .sort({ appointmentDate: -1 });
  
  res.json({
    success: true,
    count: appointments.length,
    data: appointments,
  });
});

/**
 * @desc    Get patient lab results
 * @route   GET /api/patients/:id/lab-results
 * @access  Private
 */
const getPatientLabResults = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const labResults = await LabResult.find({ patientId: req.params.id })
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
 * @desc    Get patient billing history
 * @route   GET /api/patients/:id/billing
 * @access  Private
 */
const getPatientBilling = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const billing = await Billing.find({ patientId: req.params.id })
    .sort({ createdAt: -1 });
  
  const totalPaid = billing.reduce((sum, bill) => sum + bill.amountPaid, 0);
  const totalOutstanding = billing.reduce((sum, bill) => sum + bill.balance, 0);
  
  res.json({
    success: true,
    count: billing.length,
    summary: {
      totalPaid,
      totalOutstanding,
    },
    data: billing,
  });
});

/**
 * @desc    Get patient statistics
 * @route   GET /api/patients/stats
 * @access  Private/Admin
 */
const getPatientStats = asyncHandler(async (req, res) => {
  const totalPatients = await Patient.countDocuments();
  const activePatients = await Patient.countDocuments({ status: "active" });
  const inactivePatients = await Patient.countDocuments({ status: "inactive" });
  const dischargedPatients = await Patient.countDocuments({ status: "discharged" });
  
  // Patients by gender
  const malePatients = await Patient.countDocuments({ gender: "male" });
  const femalePatients = await Patient.countDocuments({ gender: "female" });
  
  // Recent patients (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentPatients = await Patient.countDocuments({
    createdAt: { $gte: thirtyDaysAgo },
  });
  
  res.json({
    success: true,
    data: {
      totalPatients,
      activePatients,
      inactivePatients,
      dischargedPatients,
      malePatients,
      femalePatients,
      recentPatients,
    },
  });
});

/**
 * @desc    Search patients
 * @route   GET /api/patients/search/:query
 * @access  Private
 */
const searchPatients = asyncHandler(async (req, res) => {
  const { query } = req.params;
  
  if (!query || query.length < 2) {
    throw new ApiError(400, "Search query must be at least 2 characters");
  }
  
  const patients = await Patient.find({
    $or: [
      { firstName: { $regex: query, $options: "i" } },
      { lastName: { $regex: query, $options: "i" } },
      { patientId: { $regex: query, $options: "i" } },
      { phone: { $regex: query, $options: "i" } },
    ],
  })
    .limit(20)
    .select("patientId firstName lastName phone gender status");
  
  res.json({
    success: true,
    count: patients.length,
    data: patients,
  });
});

export {
  getPatients,
  getPatientById,
  getPatientByPatientId,
  createPatient,
  updatePatient,
  deletePatient,
  getPatientAppointments,
  getPatientLabResults,
  getPatientBilling,
  getPatientStats,
  searchPatients,
};