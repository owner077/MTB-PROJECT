import express from "express";
import {
  getInvoices,
  getInvoiceById,
  getInvoiceByNumber,
  getInvoicesByPatient,
  createInvoice,
  makePayment,
  applyDiscountToInvoice,
  cancelInvoice,
  getBillingStats,
  getOverdueInvoices,
  getInvoiceSummary,
} from "../controllers/billingController.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminOnly, adminOrReceptionist } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All billing routes require authentication
router.use(protect);

// Statistics route (admin only)
router.get("/stats", adminOnly, getBillingStats);

// Overdue invoices (admin and receptionist)
router.get("/overdue", adminOrReceptionist, getOverdueInvoices);

// Get invoice by invoice number (must be before /:id)
router.get("/invoice/:invoiceNumber", getInvoiceByNumber);

// Get invoices by patient
router.get("/patient/:patientId", getInvoicesByPatient);

// Get invoice summary
router.get("/:id/summary", getInvoiceSummary);

// Payment route
router.put("/:id/pay", adminOrReceptionist, makePayment);

// Discount route (admin only)
router.put("/:id/discount", adminOnly, applyDiscountToInvoice);

// Cancel invoice (admin only)
router.put("/:id/cancel", adminOnly, cancelInvoice);

// Main billing CRUD routes
router.route("/")
  .get(getInvoices)
  .post(adminOrReceptionist, createInvoice);

router.route("/:id")
  .get(getInvoiceById);

export default router;