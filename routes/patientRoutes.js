import express from "express";
import {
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
} from "../controllers/patientController.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly, checkPatientAccess } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All patient routes require authentication
router.use(protect);

// Statistics route (admin only)
router.get("/stats", adminOnly, getPatientStats);

// Search route (must be before /:id to avoid conflict)
router.get("/search/:query", searchPatients);

// Get patient by patientId (MTB20260001 format)
router.get("/pid/:patientId", getPatientByPatientId);

// Get patient appointments, lab results, billing
router.get("/:id/appointments", checkPatientAccess, getPatientAppointments);
router.get("/:id/lab-results", checkPatientAccess, getPatientLabResults);
router.get("/:id/billing", checkPatientAccess, getPatientBilling);

// Main patient CRUD routes
router.route("/")
  .get(getPatients)
  .post(createPatient);

router.route("/:id")
  .get(checkPatientAccess, getPatientById)
  .put(checkPatientAccess, updatePatient)
  .delete(adminOnly, deletePatient);

export default router;