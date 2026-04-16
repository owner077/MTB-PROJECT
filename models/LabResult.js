import mongoose from "mongoose";

const labResultSchema = new mongoose.Schema(
  {
    resultId: {
      type: String,
      unique: true,
      required: [true, "Result ID irakenewe"],
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Umurwayi arakenewe"],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Muganga usabye bipimo arakenewe"],
    },
    labTechnicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Lab technician ukoze bipimo arakenewe"],
    },
    testName: {
      type: String,
      required: [true, "Izina ry'ikipimo rirakenewe"],
      trim: true,
    },
    testCategory: {
      type: String,
      enum: [
        "hematology",      // Amaraso
        "biochemistry",    // Biokemiste
        "microbiology",    // Mikorobe
        "urinalysis",      // Inkari
        "radiology",       // X-ray, CT scan, MRI
        "pathology",       // Pathologie
        "immunology",      // Imitekerereze
        "serology",        // Serologie
        "toxicology",      // Ibintu bitubiri
        "genetics",        // Genetique
        "other",
      ],
      required: [true, "Ubwoko bw'ikipimo burakenewe"],
    },
    sampleType: {
      type: String,
      enum: [
        "blood",
        "urine",
        "stool",
        "saliva",
        "tissue",
        "swab",
        "sputum",
        "cerebrospinal",
        "other",
      ],
      required: [true, "Ubwoko bw'ibyo byakozweho bipimo burakenewe"],
    },
    sampleCollectionDate: {
      type: Date,
      required: [true, "Itariki yakozweho ibipimo irakenewe"],
    },
    testDate: {
      type: Date,
      default: Date.now,
    },
    resultDate: {
      type: Date,
    },
    results: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "Ibisubizo by'ibipimo birakenewe"],
    },
    referenceRange: {
      type: String,
      help: "Normal reference range for this test",
    },
    interpretation: {
      type: String,
      enum: ["normal", "abnormal", "critical", "inconclusive"],
      default: "normal",
    },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed", "cancelled", "verified"],
      default: "pending",
    },
    urgency: {
      type: String,
      enum: ["routine", "urgent", "stat", "critical"],
      default: "routine",
    },
    notes: {
      type: String,
    },
    doctorComments: {
      type: String,
    },
    attachments: [
      {
        fileName: { type: String },
        fileUrl: { type: String },
        fileType: { type: String },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    isAbnormal: {
      type: Boolean,
      default: false,
    },
    requiresFollowUp: {
      type: Boolean,
      default: false,
    },
    followUpDate: {
      type: Date,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    verifiedAt: {
      type: Date,
    },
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

// Generate unique result ID mbere yo kubika
labResultSchema.pre("save", async function (next) {
  if (!this.resultId) {
    const year = new Date().getFullYear();
    const prefix = this.testCategory.substring(0, 3).toUpperCase();
    const count = await mongoose.model("LabResult").countDocuments();
    this.resultId = `LAB${year}${prefix}${(count + 1).toString().padStart(5, "0")}`;
  }
  next();
});

// Check if result is abnormal
labResultSchema.methods.checkAbnormal = function () {
  if (this.interpretation === "abnormal" || this.interpretation === "critical") {
    this.isAbnormal = true;
    this.requiresFollowUp = true;
  } else {
    this.isAbnormal = false;
  }
  return this.isAbnormal;
};

// Complete the test results
labResultSchema.methods.complete = async function (results, interpretation) {
  this.results = results;
  this.interpretation = interpretation;
  this.resultDate = new Date();
  this.status = "completed";
  this.checkAbnormal();
  return await this.save();
};

// Verify results (by senior lab tech or doctor)
labResultSchema.methods.verify = async function (userId) {
  this.status = "verified";
  this.verifiedBy = userId;
  this.verifiedAt = new Date();
  return await this.save();
};

// Mark as critical (emergency)
labResultSchema.methods.markAsCritical = async function () {
  this.urgency = "critical";
  this.interpretation = "critical";
  this.isAbnormal = true;
  this.requiresFollowUp = true;
  return await this.save();
};

// Add attachment (file)
labResultSchema.methods.addAttachment = async function (fileName, fileUrl, fileType) {
  this.attachments.push({
    fileName,
    fileUrl,
    fileType,
    uploadedAt: new Date(),
  });
  return await this.save();
};

// Add doctor comments
labResultSchema.methods.addDoctorComments = async function (comments) {
  this.doctorComments = comments;
  return await this.save();
};

// Get days since sample collection
labResultSchema.methods.daysSinceCollection = function () {
  const today = new Date();
  const collection = new Date(this.sampleCollectionDate);
  const diffTime = today - collection;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Check if results are delayed (> 3 days)
labResultSchema.methods.isDelayed = function () {
  if (this.status !== "completed" && this.daysSinceCollection() > 3) {
    return true;
  }
  return false;
};

const LabResult = mongoose.model("LabResult", labResultSchema);

export default LabResult;