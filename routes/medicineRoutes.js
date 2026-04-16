import express from "express";
import {
  getMedicines,
  getMedicineById,
  getMedicineByMedicineId,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  addStock,
  reduceStock,
  getLowStockAlerts,
  getExpiredMedicines,
  getExpiringSoon,
  getMedicineStats,
  getMedicinesByCategory,
} from "../controllers/medicineController.js";
import { protect } from "../middleware/authMiddleware.js";
import { checkRole } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All medicine routes require authentication
router.use(protect);

// Alert routes (must be before /:id to avoid conflict)
router.get("/alerts/low-stock", checkRole("admin", "pharmacist"), getLowStockAlerts);
router.get("/alerts/expired", checkRole("admin", "pharmacist"), getExpiredMedicines);
router.get("/alerts/expiring-soon", checkRole("admin", "pharmacist"), getExpiringSoon);

// Statistics route
router.get("/stats", checkRole("admin", "pharmacist"), getMedicineStats);

// Get medicine by category
router.get("/category/:category", getMedicinesByCategory);

// Get medicine by medicineId (MID format)
router.get("/mid/:medicineId", getMedicineByMedicineId);

// Stock management routes
router.put("/:id/add-stock", checkRole("admin", "pharmacist"), addStock);
router.put("/:id/reduce-stock", checkRole("admin", "pharmacist"), reduceStock);

// Main medicine CRUD routes
router.route("/")
  .get(getMedicines)
  .post(checkRole("admin", "pharmacist"), createMedicine);

router.route("/:id")
  .get(getMedicineById)
  .put(checkRole("admin", "pharmacist"), updateMedicine)
  .delete(checkRole("admin"), deleteMedicine);

export default router;