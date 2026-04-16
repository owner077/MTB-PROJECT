import express from "express";
import {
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
} from "../controllers/labController.js";
import { protect } from "../middleware/authMiddleware.js";
import { checkRole, doctorOnly } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All lab routes require authentication
router.use(protect);

// Statistics route (admin only)
router.get("/stats", checkRole("admin"), getLabStats);

// Pending tests (lab technicians)
router.get("/pending", checkRole("admin", "pharmacist"), getPendingTests);

// Abnormal results (doctors)
router.get("/abnormal", doctorOnly, getAbnormalResults);

// Get lab results by patient
router.get("/patient/:patientId", getLabResultsByPatient);

// Create lab test (doctor only)
router.post("/", doctorOnly, createLabResult);

// Add results (lab technician)
router.put("/:id/results", checkRole("admin", "pharmacist"), addLabResults);

// Verify lab results
router.put("/:id/verify", checkRole("admin", "pharmacist"), verifyLabResult);

// Mark as critical
router.put("/:id/critical", checkRole("admin", "doctor", "pharmacist"), markAsCritical);

// Add doctor comments
router.put("/:id/comments", doctorOnly, addDoctorComments);

// Add attachment
router.post("/:id/attachments", addAttachment);

// Cancel lab test
router.put("/:id/cancel", checkRole("admin", "doctor"), cancelLabTest);

// Main lab results routes
router.route("/")
  .get(getLabResults);

router.route("/:id")
  .get(getLabResultById);

export default router;