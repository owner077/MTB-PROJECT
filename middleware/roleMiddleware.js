/**
 * Role-based access control middleware
 * These middlewares must be used AFTER the protect middleware
 */

/**
 * Check if user has specific role(s)
 * @param  {...string} roles - Allowed roles (admin, doctor, nurse, pharmacist, receptionist)
 * @returns {Function} Middleware function
 */
const checkRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401);
      throw new Error("Not authorized, no user found");
    }

    if (!roles.includes(req.user.role)) {
      res.status(403);
      throw new Error(`Access denied. Role '${req.user.role}' is not authorized`);
    }

    next();
  };
};

/**
 * Allow only admins
 */
const adminOnly = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "admin") {
    res.status(403);
    throw new Error("Access denied. Admin only route");
  }

  next();
};

/**
 * Allow only doctors
 */
const doctorOnly = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "doctor") {
    res.status(403);
    throw new Error("Access denied. Doctors only route");
  }

  next();
};

/**
 * Allow only doctors and nurses
 */
const doctorOrNurse = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "doctor" && req.user.role !== "nurse") {
    res.status(403);
    throw new Error("Access denied. Doctors and nurses only");
  }

  next();
};

/**
 * Allow only pharmacists
 */
const pharmacistOnly = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "pharmacist") {
    res.status(403);
    throw new Error("Access denied. Pharmacist only route");
  }

  next();
};

/**
 * Allow only receptionists
 */
const receptionistOnly = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "receptionist") {
    res.status(403);
    throw new Error("Access denied. Receptionist only route");
  }

  next();
};

/**
 * Allow admin and doctors
 */
const adminOrDoctor = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "admin" && req.user.role !== "doctor") {
    res.status(403);
    throw new Error("Access denied. Admin or doctors only");
  }

  next();
};

/**
 * Allow admin and receptionists
 */
const adminOrReceptionist = (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error("Not authorized, no user found");
  }

  if (req.user.role !== "admin" && req.user.role !== "receptionist") {
    res.status(403);
    throw new Error("Access denied. Admin or receptionist only");
  }

  next();
};

/**
 * Check if user has access to specific patient data
 * Used for doctors to only see their own patients
 */
const checkPatientAccess = async (req, res, next) => {
  const patientId = req.params.id || req.params.patientId;
  
  if (!patientId) {
    return next();
  }

  // Admin can access all
  if (req.user.role === "admin") {
    return next();
  }

  // Import Patient model here to avoid circular dependency
  const Patient = (await import("../models/Patient.js")).default;

  const patient = await Patient.findById(patientId);

  if (!patient) {
    res.status(404);
    throw new Error("Patient not found");
  }

  // Doctor can access patients they registered or have appointments with
  if (req.user.role === "doctor") {
    const Appointment = (await import("../models/Appointment.js")).default;
    
    const hasAppointment = await Appointment.findOne({
      patientId: patientId,
      doctorId: req.user._id,
    });

    if (patient.registeredBy.toString() === req.user._id.toString() || hasAppointment) {
      return next();
    }
  }

  // Nurse can access patients they registered
  if (req.user.role === "nurse") {
    if (patient.registeredBy.toString() === req.user._id.toString()) {
      return next();
    }
  }

  // Receptionist can access patients they registered
  if (req.user.role === "receptionist") {
    if (patient.registeredBy.toString() === req.user._id.toString()) {
      return next();
    }
  }

  res.status(403);
  throw new Error("Access denied. You don't have permission to access this patient's data");
};

export {
  checkRole,
  adminOnly,
  doctorOnly,
  doctorOrNurse,
  pharmacistOnly,
  receptionistOnly,
  adminOrDoctor,
  adminOrReceptionist,
  checkPatientAccess,
};