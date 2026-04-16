import express from "express";
import {
  getServices,
  getServiceById,
  getServiceByServiceId,
  createService,
  updateService,
  deleteService,
  toggleServiceAvailability,
  applyDiscount,
  getServicePricing,
  getServicesByCategory,
  getServicesByDepartment,
  getServiceStats,
  getConsultationServices,
} from "../controllers/serviceController.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All service routes require authentication
router.use(protect);

// Statistics route (admin only)
router.get("/stats", adminOnly, getServiceStats);

// Consultation services (most common)
router.get("/consultations", getConsultationServices);

// Get services by category or department (must be before /:id)
router.get("/category/:category", getServicesByCategory);
router.get("/department/:department", getServicesByDepartment);

// Get service by serviceId (SID format)
router.get("/sid/:serviceId", getServiceByServiceId);

// Get service pricing details
router.get("/:id/pricing", getServicePricing);

// Admin only routes for managing services
router.post("/", adminOnly, createService);
router.put("/:id/toggle-availability", adminOnly, toggleServiceAvailability);
router.put("/:id/apply-discount", adminOnly, applyDiscount);

// Main service CRUD routes
router.route("/")
  .get(getServices);

router.route("/:id")
  .get(getServiceById)
  .put(adminOnly, updateService)
  .delete(adminOnly, deleteService);

export default router;