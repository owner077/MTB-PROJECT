import Billing from "../models/Billing.js";
import Patient from "../models/Patient.js";
import Service from "../models/Service.js";
import Medicine from "../models/Medicine.js";
import Appointment from "../models/Appointment.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all invoices
 * @route   GET /api/billing
 * @access  Private
 */
const getInvoices = asyncHandler(async (req, res) => {
  const { 
    paymentStatus, 
    patientId,
    startDate,
    endDate,
    page = 1, 
    limit = 20 
  } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (patientId) filter.patientId = patientId;
  
  // Date range filter
  if (startDate || endDate) {
    filter.billingDate = {};
    if (startDate) filter.billingDate.$gte = new Date(startDate);
    if (endDate) filter.billingDate.$lte = new Date(endDate);
  }
  
  // Role-based filtering
  if (req.user.role === "receptionist") {
    // Receptionists see all invoices (they handle payments)
    // No additional filter
  }
  
  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const invoices = await Billing.find(filter)
    .populate("patientId", "firstName lastName patientId phone")
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));
  
  const total = await Billing.countDocuments(filter);
  
  // Calculate summary
  const totalAmount = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const totalOutstanding = invoices.reduce((sum, inv) => sum + inv.balance, 0);
  
  res.json({
    success: true,
    count: invoices.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    summary: {
      totalAmount,
      totalPaid,
      totalOutstanding,
    },
    data: invoices,
  });
});

/**
 * @desc    Get single invoice by ID
 * @route   GET /api/billing/:id
 * @access  Private
 */
const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await Billing.findById(req.params.id)
    .populate("patientId", "firstName lastName patientId phone address")
    .populate("createdBy", "name email")
    .populate("services.serviceId", "name description")
    .populate("medicines.medicineId", "name strength");
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  res.json({
    success: true,
    data: invoice,
  });
});

/**
 * @desc    Get invoice by invoice number
 * @route   GET /api/billing/invoice/:invoiceNumber
 * @access  Private
 */
const getInvoiceByNumber = asyncHandler(async (req, res) => {
  const invoice = await Billing.findOne({ invoiceNumber: req.params.invoiceNumber })
    .populate("patientId", "firstName lastName patientId phone")
    .populate("createdBy", "name");
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  res.json({
    success: true,
    data: invoice,
  });
});

/**
 * @desc    Get invoices by patient
 * @route   GET /api/billing/patient/:patientId
 * @access  Private
 */
const getInvoicesByPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  const invoices = await Billing.find({ patientId })
    .populate("createdBy", "name")
    .sort({ createdAt: -1 });
  
  const totalAmount = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const totalOutstanding = invoices.reduce((sum, inv) => sum + inv.balance, 0);
  
  res.json({
    success: true,
    count: invoices.length,
    summary: {
      totalAmount,
      totalPaid,
      totalOutstanding,
    },
    data: invoices,
  });
});

/**
 * @desc    Create a new invoice
 * @route   POST /api/billing
 * @access  Private (Admin, Receptionist)
 */
const createInvoice = asyncHandler(async (req, res) => {
  const {
    patientId,
    appointmentId,
    services,
    medicines,
    taxPercentage,
    discount,
    insuranceProvider,
    insurancePolicyNumber,
    insuranceCoverageAmount,
    dueDate,
    notes,
  } = req.body;
  
  // Check if patient exists
  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }
  
  // Process services
  let processedServices = [];
  let subtotal = 0;
  
  if (services && services.length > 0) {
    for (const item of services) {
      const service = await Service.findById(item.serviceId);
      if (!service) {
        throw new ApiError(404, `Service not found: ${item.serviceId}`);
      }
      
      const quantity = item.quantity || 1;
      const unitPrice = service.getFinalPrice(); // Apply service discount
      const totalPrice = unitPrice * quantity;
      
      processedServices.push({
        serviceId: service._id,
        serviceName: service.name,
        quantity,
        unitPrice,
        discount: service.discountPercentage,
        totalPrice,
      });
      
      subtotal += totalPrice;
    }
  }
  
  // Process medicines
  let processedMedicines = [];
  
  if (medicines && medicines.length > 0) {
    for (const item of medicines) {
      const medicine = await Medicine.findById(item.medicineId);
      if (!medicine) {
        throw new ApiError(404, `Medicine not found: ${item.medicineId}`);
      }
      
      const quantity = item.quantity || 1;
      const unitPrice = medicine.sellingPrice;
      const totalPrice = unitPrice * quantity;
      
      // Check stock
      if (medicine.quantityInStock < quantity) {
        throw new ApiError(400, `Insufficient stock for ${medicine.name}. Available: ${medicine.quantityInStock}`);
      }
      
      processedMedicines.push({
        medicineId: medicine._id,
        medicineName: medicine.name,
        quantity,
        unitPrice,
        totalPrice,
      });
      
      subtotal += totalPrice;
      
      // Reduce stock
      await medicine.reduceStock(quantity);
    }
  }
  
  // Calculate totals
  const taxAmount = (subtotal * (taxPercentage || 0)) / 100;
  const discountAmount = discount || 0;
  const totalAmount = subtotal + taxAmount - discountAmount;
  
  // Create invoice
  const invoice = await Billing.create({
    patientId,
    appointmentId: appointmentId || null,
    services: processedServices,
    medicines: processedMedicines,
    subtotal,
    taxPercentage: taxPercentage || 0,
    tax: taxAmount,
    discount: discountAmount,
    totalAmount,
    amountPaid: 0,
    balance: totalAmount,
    paymentStatus: "pending",
    insuranceProvider: insuranceProvider || "",
    insurancePolicyNumber: insurancePolicyNumber || "",
    insuranceCoverageAmount: insuranceCoverageAmount || 0,
    billingDate: new Date(),
    dueDate: dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    notes: notes || "",
    createdBy: req.user._id,
  });
  
  res.status(201).json({
    success: true,
    data: invoice,
    message: "Invoice created successfully",
  });
});

/**
 * @desc    Make payment on invoice
 * @route   PUT /api/billing/:id/pay
 * @access  Private (Admin, Receptionist)
 */
const makePayment = asyncHandler(async (req, res) => {
  const { amount, paymentMethod, paymentReference } = req.body;
  
  if (!amount || amount <= 0) {
    throw new ApiError(400, "Valid payment amount is required");
  }
  
  const invoice = await Billing.findById(req.params.id);
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  if (invoice.paymentStatus === "paid") {
    throw new ApiError(400, "Invoice is already fully paid");
  }
  
  if (amount > invoice.balance) {
    throw new ApiError(400, `Payment amount cannot exceed balance of ${invoice.balance}`);
  }
  
  await invoice.makePayment(amount, paymentMethod, paymentReference);
  
  res.json({
    success: true,
    data: {
      invoiceNumber: invoice.invoiceNumber,
      amountPaid: invoice.amountPaid,
      balance: invoice.balance,
      paymentStatus: invoice.paymentStatus,
    },
    message: `Payment of ${amount} received successfully`,
  });
});

/**
 * @desc    Apply discount to invoice
 * @route   PUT /api/billing/:id/discount
 * @access  Private (Admin)
 */
const applyDiscountToInvoice = asyncHandler(async (req, res) => {
  const { discountAmount } = req.body;
  
  if (!discountAmount || discountAmount < 0) {
    throw new ApiError(400, "Valid discount amount is required");
  }
  
  const invoice = await Billing.findById(req.params.id);
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  if (invoice.paymentStatus === "paid") {
    throw new ApiError(400, "Cannot apply discount to paid invoice");
  }
  
  await invoice.applyDiscount(discountAmount);
  
  res.json({
    success: true,
    data: {
      invoiceNumber: invoice.invoiceNumber,
      originalTotal: invoice.totalAmount + invoice.discount,
      discount: invoice.discount,
      newTotal: invoice.totalAmount,
      balance: invoice.balance,
    },
    message: `Discount of ${discountAmount} applied successfully`,
  });
});

/**
 * @desc    Cancel invoice
 * @route   PUT /api/billing/:id/cancel
 * @access  Private (Admin)
 */
const cancelInvoice = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  
  const invoice = await Billing.findById(req.params.id);
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  if (invoice.paymentStatus === "paid") {
    throw new ApiError(400, "Cannot cancel a paid invoice. Process refund instead.");
  }
  
  await invoice.cancel(reason || "Cancelled by admin");
  
  // Restore medicine stock if any
  for (const medicine of invoice.medicines) {
    const med = await Medicine.findById(medicine.medicineId);
    if (med) {
      await med.addStock(medicine.quantity);
    }
  }
  
  res.json({
    success: true,
    message: "Invoice cancelled successfully",
  });
});

/**
 * @desc    Get billing statistics
 * @route   GET /api/billing/stats
 * @access  Private/Admin
 */
const getBillingStats = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  
  let dateFilter = {};
  if (startDate || endDate) {
    dateFilter.billingDate = {};
    if (startDate) dateFilter.billingDate.$gte = new Date(startDate);
    if (endDate) dateFilter.billingDate.$lte = new Date(endDate);
  }
  
  const allInvoices = await Billing.find(dateFilter);
  
  const totalRevenue = allInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
  const totalOutstanding = allInvoices.reduce((sum, inv) => sum + inv.balance, 0);
  const totalDiscount = allInvoices.reduce((sum, inv) => sum + inv.discount, 0);
  
  const paidInvoices = allInvoices.filter(inv => inv.paymentStatus === "paid").length;
  const partialInvoices = allInvoices.filter(inv => inv.paymentStatus === "partial").length;
  const pendingInvoices = allInvoices.filter(inv => inv.paymentStatus === "pending").length;
  const overdueInvoices = allInvoices.filter(inv => inv.paymentStatus === "overdue").length;
  
  // Payment methods breakdown
  const paymentMethods = {};
  for (const inv of allInvoices) {
    if (inv.paymentMethod && inv.amountPaid > 0) {
      if (!paymentMethods[inv.paymentMethod]) {
        paymentMethods[inv.paymentMethod] = 0;
      }
      paymentMethods[inv.paymentMethod] += inv.amountPaid;
    }
  }
  
  // Daily revenue (last 7 days)
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    
    const dayRevenue = allInvoices
      .filter(inv => inv.billingDate >= date && inv.billingDate < nextDate)
      .reduce((sum, inv) => sum + inv.amountPaid, 0);
    
    last7Days.push({
      date: date.toISOString().split('T')[0],
      revenue: dayRevenue,
    });
  }
  
  res.json({
    success: true,
    data: {
      totalRevenue,
      totalOutstanding,
      totalDiscount,
      invoiceCount: {
        total: allInvoices.length,
        paid: paidInvoices,
        partial: partialInvoices,
        pending: pendingInvoices,
        overdue: overdueInvoices,
      },
      paymentMethods,
      last7Days,
    },
  });
});

/**
 * @desc    Get overdue invoices
 * @route   GET /api/billing/overdue
 * @access  Private (Admin, Receptionist)
 */
const getOverdueInvoices = asyncHandler(async (req, res) => {
  const overdueInvoices = await Billing.find({
    paymentStatus: "overdue",
    balance: { $gt: 0 },
  })
    .populate("patientId", "firstName lastName patientId phone")
    .sort({ dueDate: 1 });
  
  const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + inv.balance, 0);
  
  res.json({
    success: true,
    count: overdueInvoices.length,
    totalOverdue,
    data: overdueInvoices,
  });
});

/**
 * @desc    Generate invoice summary (PDF ready)
 * @route   GET /api/billing/:id/summary
 * @access  Private
 */
const getInvoiceSummary = asyncHandler(async (req, res) => {
  const invoice = await Billing.findById(req.params.id)
    .populate("patientId", "firstName lastName patientId phone address")
    .populate("createdBy", "name");
  
  if (!invoice) {
    throw new ApiError(404, "Invoice not found");
  }
  
  const summary = invoice.getInvoiceSummary();
  
  // Add patient details
  summary.patient = {
    name: `${invoice.patientId.firstName} ${invoice.patientId.lastName}`,
    patientId: invoice.patientId.patientId,
    phone: invoice.patientId.phone,
    address: invoice.patientId.address,
  };
  
  summary.hospital = {
    name: "MTB Hospital",
    address: "Kigali, Rwanda",
    phone: "+250 788 888 888",
    email: "info@mtbhospital.com",
  };
  
  res.json({
    success: true,
    data: summary,
  });
});

export {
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
};