import Service from "../models/Service.js";
import { asyncHandler, ApiError } from "../middleware/errorMiddleware.js";

/**
 * @desc    Get all services
 * @route   GET /api/services
 * @access  Private
 */
const getServices = asyncHandler(async (req, res) => {
  const { 
    category, 
    department, 
    isAvailable, 
    search,
    page = 1, 
    limit = 20 
  } = req.query;
  
  // Build filter object
  let filter = {};
  
  if (category) filter.category = category;
  if (department) filter.department = department;
  if (isAvailable !== undefined) filter.isAvailable = isAvailable === "true";
  
  // Search by name or description
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }
  
  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const services = await Service.find(filter)
    .populate("createdBy", "name email")
    .sort({ category: 1, name: 1 })
    .skip(skip)
    .limit(parseInt(limit));
  
  const total = await Service.countDocuments(filter);
  
  res.json({
    success: true,
    count: services.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    data: services,
  });
});

/**
 * @desc    Get single service by ID
 * @route   GET /api/services/:id
 * @access  Private
 */
const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id)
    .populate("createdBy", "name email");
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  res.json({
    success: true,
    data: service,
  });
});

/**
 * @desc    Get service by service ID (CON0001)
 * @route   GET /api/services/sid/:serviceId
 * @access  Private
 */
const getServiceByServiceId = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ serviceId: req.params.serviceId })
    .populate("createdBy", "name email");
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  res.json({
    success: true,
    data: service,
  });
});

/**
 * @desc    Create a new service
 * @route   POST /api/services
 * @access  Private/Admin
 */
const createService = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    category,
    department,
    price,
    duration,
    requiresDoctor,
    requiresReferral,
    requiresAppointment,
    preparationInstructions,
    followUpRequired,
    followUpDays,
    discountPercentage,
    insuranceCoverage,
    insurancePercentage,
  } = req.body;
  
  // Check if service name already exists
  const serviceExists = await Service.findOne({ name });
  if (serviceExists) {
    throw new ApiError(400, "Service with this name already exists");
  }
  
  // Create service
  const service = await Service.create({
    name,
    description,
    category,
    department,
    price,
    duration: duration || 30,
    requiresDoctor: requiresDoctor || false,
    requiresReferral: requiresReferral || false,
    requiresAppointment: requiresAppointment !== undefined ? requiresAppointment : true,
    preparationInstructions: preparationInstructions || "",
    followUpRequired: followUpRequired || false,
    followUpDays: followUpDays || 0,
    discountPercentage: discountPercentage || 0,
    insuranceCoverage: insuranceCoverage || false,
    insurancePercentage: insurancePercentage || 0,
    isAvailable: true,
    createdBy: req.user._id,
  });
  
  if (service) {
    res.status(201).json({
      success: true,
      data: service,
      message: "Service created successfully",
    });
  } else {
    throw new ApiError(400, "Invalid service data");
  }
});

/**
 * @desc    Update service
 * @route   PUT /api/services/:id
 * @access  Private/Admin
 */
const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  const {
    name,
    description,
    category,
    department,
    price,
    duration,
    requiresDoctor,
    requiresReferral,
    requiresAppointment,
    preparationInstructions,
    followUpRequired,
    followUpDays,
    discountPercentage,
    insuranceCoverage,
    insurancePercentage,
    isAvailable,
  } = req.body;
  
  // Check if name is being changed and if it already exists
  if (name && name !== service.name) {
    const nameExists = await Service.findOne({ name });
    if (nameExists) {
      throw new ApiError(400, "Service with this name already exists");
    }
    service.name = name;
  }
  
  // Update fields
  if (description) service.description = description;
  if (category) service.category = category;
  if (department) service.department = department;
  if (price !== undefined) service.price = price;
  if (duration !== undefined) service.duration = duration;
  if (requiresDoctor !== undefined) service.requiresDoctor = requiresDoctor;
  if (requiresReferral !== undefined) service.requiresReferral = requiresReferral;
  if (requiresAppointment !== undefined) service.requiresAppointment = requiresAppointment;
  if (preparationInstructions !== undefined) service.preparationInstructions = preparationInstructions;
  if (followUpRequired !== undefined) service.followUpRequired = followUpRequired;
  if (followUpDays !== undefined) service.followUpDays = followUpDays;
  if (discountPercentage !== undefined) service.discountPercentage = discountPercentage;
  if (insuranceCoverage !== undefined) service.insuranceCoverage = insuranceCoverage;
  if (insurancePercentage !== undefined) service.insurancePercentage = insurancePercentage;
  if (isAvailable !== undefined) service.isAvailable = isAvailable;
  
  await service.save();
  
  res.json({
    success: true,
    data: service,
    message: "Service updated successfully",
  });
});

/**
 * @desc    Delete service
 * @route   DELETE /api/services/:id
 * @access  Private/Admin
 */
const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  // Soft delete - just mark as unavailable
  service.isAvailable = false;
  await service.save();
  
  res.json({
    success: true,
    message: "Service deactivated successfully",
  });
});

/**
 * @desc    Toggle service availability
 * @route   PUT /api/services/:id/toggle-availability
 * @access  Private/Admin
 */
const toggleServiceAvailability = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  await service.toggleAvailability();
  
  res.json({
    success: true,
    data: {
      _id: service._id,
      name: service.name,
      isAvailable: service.isAvailable,
    },
    message: `Service ${service.isAvailable ? "activated" : "deactivated"} successfully`,
  });
});

/**
 * @desc    Apply discount to service
 * @route   PUT /api/services/:id/apply-discount
 * @access  Private/Admin
 */
const applyDiscount = asyncHandler(async (req, res) => {
  const { percentage } = req.body;
  
  if (percentage === undefined || percentage < 0 || percentage > 100) {
    throw new ApiError(400, "Discount percentage must be between 0 and 100");
  }
  
  const service = await Service.findById(req.params.id);
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  await service.applyDiscount(percentage);
  
  res.json({
    success: true,
    data: {
      _id: service._id,
      name: service.name,
      originalPrice: service.price,
      discountPercentage: service.discountPercentage,
      finalPrice: service.getFinalPrice(),
      patientPayable: service.getPatientPayable(),
      insuranceAmount: service.getInsuranceAmount(),
    },
    message: `${percentage}% discount applied to ${service.name}`,
  });
});

/**
 * @desc    Get service pricing details (including calculations)
 * @route   GET /api/services/:id/pricing
 * @access  Private
 */
const getServicePricing = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  
  if (!service) {
    throw new ApiError(404, "Service not found");
  }
  
  res.json({
    success: true,
    data: {
      _id: service._id,
      name: service.name,
      originalPrice: service.price,
      discountPercentage: service.discountPercentage,
      finalPrice: service.getFinalPrice(),
      insuranceCoverage: service.insuranceCoverage,
      insurancePercentage: service.insurancePercentage,
      insuranceAmount: service.getInsuranceAmount(),
      patientPayable: service.getPatientPayable(),
    },
  });
});

/**
 * @desc    Get services by category
 * @route   GET /api/services/category/:category
 * @access  Private
 */
const getServicesByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  
  const validCategories = [
    "consultation", "laboratory", "radiology", "surgery", "emergency",
    "inpatient", "outpatient", "maternity", "dental", "physiotherapy",
    "vaccination", "ambulance", "other"
  ];
  
  if (!validCategories.includes(category)) {
    throw new ApiError(400, "Invalid category");
  }
  
  const services = await Service.find({ category, isAvailable: true })
    .select("serviceId name description price duration requiresAppointment")
    .sort({ name: 1 });
  
  res.json({
    success: true,
    count: services.length,
    data: services,
  });
});

/**
 * @desc    Get services by department
 * @route   GET /api/services/department/:department
 * @access  Private
 */
const getServicesByDepartment = asyncHandler(async (req, res) => {
  const { department } = req.params;
  
  const services = await Service.find({ department, isAvailable: true })
    .select("serviceId name description price")
    .sort({ name: 1 });
  
  res.json({
    success: true,
    count: services.length,
    data: services,
  });
});

/**
 * @desc    Get service statistics
 * @route   GET /api/services/stats
 * @access  Private/Admin
 */
const getServiceStats = asyncHandler(async (req, res) => {
  const totalServices = await Service.countDocuments();
  const availableServices = await Service.countDocuments({ isAvailable: true });
  const unavailableServices = await Service.countDocuments({ isAvailable: false });
  
  // Services by category
  const categories = {};
  const allServices = await Service.find();
  
  for (const service of allServices) {
    if (!categories[service.category]) {
      categories[service.category] = 0;
    }
    categories[service.category]++;
  }
  
  // Services by department
  const departments = {};
  for (const service of allServices) {
    if (!departments[service.department]) {
      departments[service.department] = 0;
    }
    departments[service.department]++;
  }
  
  // Price range stats
  const servicesWithInsurance = await Service.countDocuments({ insuranceCoverage: true });
  const servicesWithDiscount = await Service.countDocuments({ discountPercentage: { $gt: 0 } });
  
  res.json({
    success: true,
    data: {
      totalServices,
      availableServices,
      unavailableServices,
      servicesWithInsurance,
      servicesWithDiscount,
      categories,
      departments,
    },
  });
});

/**
 * @desc    Get consultation services (most common)
 * @route   GET /api/services/consultations
 * @access  Private
 */
const getConsultationServices = asyncHandler(async (req, res) => {
  const services = await Service.find({ 
    category: "consultation", 
    isAvailable: true 
  }).select("serviceId name description price duration");
  
  res.json({
    success: true,
    count: services.length,
    data: services,
  });
});

export {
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
};