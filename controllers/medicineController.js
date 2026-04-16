import Medicine from "../models/Medicine.js";
import User from "../models/User.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all medicines
 * @route   GET /api/medicines
 * @access  Private
 */
const getMedicines = asyncHandler(async (req, res) => {
  const { 
    category, 
    form, 
    status, 
    search, 
    lowStock,
    expired,
    page = 1, 
    limit = 20 
  } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (category) filter.category = category;
  if (form) filter.form = form;
  if (status) filter.status = status;
  
  // Search by name, genericName, manufacturer
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { genericName: { $regex: search, $options: "i" } },
      { manufacturer: { $regex: search, $options: "i" } },
      { batchNumber: { $regex: search, $options: "i" } },
    ];
  }
  
  // Low stock filter (quantity <= reorderLevel)
  if (lowStock === "true") {
    filter.$expr = { $lte: ["$quantityInStock", "$reorderLevel"] };
  }
  
  // Expired medicines filter
  if (expired === "true") {
    filter.expiryDate = { $lt: new Date() };
    filter.status = "expired";
  }
  
  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const medicines = await Medicine.find(filter)
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));
  
  const total = await Medicine.countDocuments(filter);
  
  res.json({
    success: true,
    count: medicines.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    data: medicines,
  });
});

/**
 * @desc    Get single medicine by ID
 * @route   GET /api/medicines/:id
 * @access  Private
 */
const getMedicineById = asyncHandler(async (req, res) => {
  const medicine = await Medicine.findById(req.params.id)
    .populate("createdBy", "name email");
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  res.json({
    success: true,
    data: medicine,
  });
});

/**
 * @desc    Get medicine by medicine ID (ANT00001)
 * @route   GET /api/medicines/mid/:medicineId
 * @access  Private
 */
const getMedicineByMedicineId = asyncHandler(async (req, res) => {
  const medicine = await Medicine.findOne({ medicineId: req.params.medicineId })
    .populate("createdBy", "name email");
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  res.json({
    success: true,
    data: medicine,
  });
});

/**
 * @desc    Create a new medicine
 * @route   POST /api/medicines
 * @access  Private/Admin/Pharmacist
 */
const createMedicine = asyncHandler(async (req, res) => {
  const {
    name,
    genericName,
    category,
    form,
    strength,
    manufacturer,
    batchNumber,
    quantityInStock,
    unitPrice,
    sellingPrice,
    expiryDate,
    manufacturingDate,
    location,
    reorderLevel,
    maximumStock,
    prescriptionRequired,
    description,
    sideEffects,
    indications,
  } = req.body;
  
  // Check if batch number already exists
  const batchExists = await Medicine.findOne({ batchNumber });
  if (batchExists) {
    throw new ApiError(400, "Batch number already exists");
  }
  
  // Calculate initial status
  let initialStatus = "available";
  const now = new Date();
  const expiry = new Date(expiryDate);
  
  if (expiry < now) {
    initialStatus = "expired";
  } else if (quantityInStock <= 0) {
    initialStatus = "out_of_stock";
  } else if (quantityInStock <= (reorderLevel || 50)) {
    initialStatus = "low_stock";
  }
  
  // Create medicine
  const medicine = await Medicine.create({
    name,
    genericName: genericName || "",
    category,
    form,
    strength,
    manufacturer,
    batchNumber,
    quantityInStock: quantityInStock || 0,
    unitPrice,
    sellingPrice,
    expiryDate,
    manufacturingDate,
    location: location || {},
    reorderLevel: reorderLevel || 50,
    maximumStock: maximumStock || 500,
    prescriptionRequired: prescriptionRequired !== undefined ? prescriptionRequired : true,
    description: description || "",
    sideEffects: sideEffects || [],
    indications: indications || [],
    status: initialStatus,
    createdBy: req.user._id,
  });
  
  if (medicine) {
    res.status(201).json({
      success: true,
      data: medicine,
      message: "Medicine added successfully",
    });
  } else {
    throw new ApiError(400, "Invalid medicine data");
  }
});

/**
 * @desc    Update medicine
 * @route   PUT /api/medicines/:id
 * @access  Private/Admin/Pharmacist
 */
const updateMedicine = asyncHandler(async (req, res) => {
  const medicine = await Medicine.findById(req.params.id);
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  const {
    name,
    genericName,
    category,
    form,
    strength,
    manufacturer,
    unitPrice,
    sellingPrice,
    location,
    reorderLevel,
    maximumStock,
    prescriptionRequired,
    description,
    sideEffects,
    indications,
  } = req.body;
  
  // Update fields
  if (name) medicine.name = name;
  if (genericName) medicine.genericName = genericName;
  if (category) medicine.category = category;
  if (form) medicine.form = form;
  if (strength) medicine.strength = strength;
  if (manufacturer) medicine.manufacturer = manufacturer;
  if (unitPrice !== undefined) medicine.unitPrice = unitPrice;
  if (sellingPrice !== undefined) medicine.sellingPrice = sellingPrice;
  if (location) medicine.location = location;
  if (reorderLevel !== undefined) medicine.reorderLevel = reorderLevel;
  if (maximumStock !== undefined) medicine.maximumStock = maximumStock;
  if (prescriptionRequired !== undefined) medicine.prescriptionRequired = prescriptionRequired;
  if (description) medicine.description = description;
  if (sideEffects) medicine.sideEffects = sideEffects;
  if (indications) medicine.indications = indications;
  
  // Update status based on new data
  await medicine.updateStatus();
  
  await medicine.save();
  
  res.json({
    success: true,
    data: medicine,
    message: "Medicine updated successfully",
  });
});

/**
 * @desc    Delete medicine
 * @route   DELETE /api/medicines/:id
 * @access  Private/Admin
 */
const deleteMedicine = asyncHandler(async (req, res) => {
  const medicine = await Medicine.findById(req.params.id);
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  // Soft delete - change status to discontinued
  medicine.status = "discontinued";
  await medicine.save();
  
  res.json({
    success: true,
    message: "Medicine discontinued successfully",
  });
});

/**
 * @desc    Add stock to medicine
 * @route   PUT /api/medicines/:id/add-stock
 * @access  Private/Admin/Pharmacist
 */
const addStock = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  
  if (!quantity || quantity <= 0) {
    throw new ApiError(400, "Valid quantity is required");
  }
  
  const medicine = await Medicine.findById(req.params.id);
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  await medicine.addStock(quantity);
  
  res.json({
    success: true,
    data: {
      medicineId: medicine.medicineId,
      name: medicine.name,
      quantityInStock: medicine.quantityInStock,
      status: medicine.status,
    },
    message: `${quantity} units added to stock. New stock: ${medicine.quantityInStock}`,
  });
});

/**
 * @desc    Reduce stock (dispense medicine)
 * @route   PUT /api/medicines/:id/reduce-stock
 * @access  Private/Admin/Pharmacist
 */
const reduceStock = asyncHandler(async (req, res) => {
  const { quantity, prescriptionNumber } = req.body;
  
  if (!quantity || quantity <= 0) {
    throw new ApiError(400, "Valid quantity is required");
  }
  
  const medicine = await Medicine.findById(req.params.id);
  
  if (!medicine) {
    throw new ApiError(404, "Medicine not found");
  }
  
  // Check if prescription is required
  if (medicine.prescriptionRequired && !prescriptionNumber) {
    throw new ApiError(400, "Prescription number is required for this medicine");
  }
  
  try {
    await medicine.reduceStock(quantity);
    
    res.json({
      success: true,
      data: {
        medicineId: medicine.medicineId,
        name: medicine.name,
        quantityInStock: medicine.quantityInStock,
        status: medicine.status,
        prescriptionNumber: prescriptionNumber || null,
      },
      message: `${quantity} units dispensed. Remaining stock: ${medicine.quantityInStock}`,
    });
  } catch (error) {
    throw new ApiError(400, error.message);
  }
});

/**
 * @desc    Get low stock medicines (alerts)
 * @route   GET /api/medicines/alerts/low-stock
 * @access  Private/Admin/Pharmacist
 */
const getLowStockAlerts = asyncHandler(async (req, res) => {
  const medicines = await Medicine.find({
    status: "low_stock",
    isActive: true,
  }).select("medicineId name quantityInStock reorderLevel unitPrice");
  
  const criticalStock = medicines.filter(m => m.quantityInStock <= (m.reorderLevel / 2));
  
  res.json({
    success: true,
    count: medicines.length,
    criticalCount: criticalStock.length,
    data: medicines,
  });
});

/**
 * @desc    Get expired medicines
 * @route   GET /api/medicines/alerts/expired
 * @access  Private/Admin/Pharmacist
 */
const getExpiredMedicines = asyncHandler(async (req, res) => {
  const medicines = await Medicine.find({
    expiryDate: { $lt: new Date() },
    status: "expired",
  }).select("medicineId name batchNumber expiryDate quantityInStock unitPrice");
  
  res.json({
    success: true,
    count: medicines.length,
    data: medicines,
  });
});

/**
 * @desc    Get medicines expiring soon (within 30 days)
 * @route   GET /api/medicines/alerts/expiring-soon
 * @access  Private/Admin/Pharmacist
 */
const getExpiringSoon = asyncHandler(async (req, res) => {
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  
  const medicines = await Medicine.find({
    expiryDate: { $gte: new Date(), $lte: thirtyDaysFromNow },
    status: { $ne: "expired" },
  }).select("medicineId name batchNumber expiryDate quantityInStock");
  
  res.json({
    success: true,
    count: medicines.length,
    data: medicines,
  });
});

/**
 * @desc    Get medicine statistics
 * @route   GET /api/medicines/stats
 * @access  Private/Admin/Pharmacist
 */
const getMedicineStats = asyncHandler(async (req, res) => {
  const totalMedicines = await Medicine.countDocuments();
  const lowStockCount = await Medicine.countDocuments({ status: "low_stock" });
  const outOfStockCount = await Medicine.countDocuments({ status: "out_of_stock" });
  const expiredCount = await Medicine.countDocuments({ status: "expired" });
  const availableCount = await Medicine.countDocuments({ status: "available" });
  
  // Total stock value
  const allMedicines = await Medicine.find();
  const totalStockValue = allMedicines.reduce(
    (sum, med) => sum + (med.quantityInStock * med.unitPrice),
    0
  );
  
  // By category
  const categories = {};
  for (const med of allMedicines) {
    if (!categories[med.category]) {
      categories[med.category] = 0;
    }
    categories[med.category]++;
  }
  
  res.json({
    success: true,
    data: {
      totalMedicines,
      lowStockCount,
      outOfStockCount,
      expiredCount,
      availableCount,
      totalStockValue,
      categories,
    },
  });
});

/**
 * @desc    Get medicines by category
 * @route   GET /api/medicines/category/:category
 * @access  Private
 */
const getMedicinesByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  
  const validCategories = [
    "antibiotic", "analgesic", "antihypertensive", "antidiabetic",
    "antimalarial", "antiviral", "antifungal", "vaccine", "vitamin", "other"
  ];
  
  if (!validCategories.includes(category)) {
    throw new ApiError(400, "Invalid category");
  }
  
  const medicines = await Medicine.find({ category, status: "available" })
    .select("medicineId name strength sellingPrice quantityInStock")
    .sort({ name: 1 });
  
  res.json({
    success: true,
    count: medicines.length,
    data: medicines,
  });
});

export {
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
};