import mongoose from "mongoose";

const patientSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      unique: true,
      required: [true, "Patient ID irakenewe"],
    },
    firstName: {
      type: String,
      required: [true, "Izina rirakenewe"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "Izina ry'umuryango rirakenewe"],
      trim: true,
    },
    dateOfBirth: {
      type: Date,
      required: [true, "Itariki y'amavuko irakenewe"],
    },
    gender: {
      type: String,
      enum: ["male", "female", "other"],
      required: [true, "Igitsina girakenewe"],
    },
    phone: {
      type: String,
      required: [true, "Telefone irakenewe"],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    address: {
      street: { type: String },
      city: { type: String },
      district: { type: String },
      province: { type: String },
    },
    emergencyContact: {
      name: { type: String },
      relationship: { type: String },
      phone: { type: String },
    },
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"],
      default: "unknown",
    },
    allergies: [
      {
        type: String,
      },
    ],
    chronicDiseases: [
      {
        disease: { type: String },
        diagnosedDate: { type: Date },
        notes: { type: String },
      },
    ],
    medicalHistory: {
      type: String,
    },
    insuranceProvider: {
      type: String,
    },
    insuranceNumber: {
      type: String,
    },
    status: {
      type: String,
      enum: ["active", "inactive", "discharged", "referred"],
      default: "active",
    },
    registeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    lastVisit: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Generate unique patient ID mbere yo kubika
patientSchema.pre("save", async function (next) {
  if (!this.patientId) {
    const year = new Date().getFullYear();
    const count = await mongoose.model("Patient").countDocuments();
    this.patientId = `MTB${year}${(count + 1).toString().padStart(4, "0")}`;
  }
  next();
});

// Virtual: full name
patientSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Method yo gusiba umurwayi (soft delete)
patientSchema.methods.deactivate = async function () {
  this.status = "inactive";
  return await this.save();
};

const Patient = mongoose.model("Patient", patientSchema);

export default Patient;