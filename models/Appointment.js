import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: String,
      unique: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
    },
    appointmentDate: {
      type: Date,
      required: true,
    },
    appointmentTime: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      default: 30,
    },
    status: {
      type: String,
      enum: ["scheduled", "pending", "confirmed", "in_progress", "completed", "cancelled", "no_show", "rescheduled"],
      default: "scheduled",
    },
    priority: {
      type: String,
      enum: ["low", "normal", "high", "emergency"],
      default: "normal",
    },
    reason: {
      type: String,
      required: true,
    },
    symptoms: String,
    notes: String,
    doctorNotes: String,
    prescription: String,
    vitalSigns: {
      temperature: Number,
      bloodPressure: String,
      heartRate: Number,
      respiratoryRate: Number,
      weight: Number,
      height: Number,
      bmi: Number,
    },
    isEmergency: {
      type: Boolean,
      default: false,
    },
    requiresFollowUp: {
      type: Boolean,
      default: false,
    },
    followUpDate: Date,
    reminderSent: {
      type: Boolean,
      default: false,
    },
    reminderDate: Date,
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancellationReason: String,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Generate appointment ID
appointmentSchema.pre("save", async function (next) {
  if (!this.appointmentId) {
    const year = new Date().getFullYear();
    const month = (new Date().getMonth() + 1).toString().padStart(2, "0");
    const count = await mongoose.model("Appointment").countDocuments();
    this.appointmentId = `APT${year}${month}${(count + 1).toString().padStart(4, "0")}`;
  }
  next();
});

// Methods
appointmentSchema.methods.cancel = async function (userId, reason) {
  this.status = "cancelled";
  this.cancelledBy = userId;
  this.cancellationReason = reason;
  return await this.save();
};

appointmentSchema.methods.complete = async function () {
  this.status = "completed";
  return await this.save();
};

appointmentSchema.methods.start = async function () {
  this.status = "in_progress";
  return await this.save();
};

const Appointment = mongoose.model("Appointment", appointmentSchema);

export default Appointment;