import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    medicineId: {
      type: String,
      unique: true,
      required: [true, "Medicine ID irakenewe"],
    },
    name: {
      type: String,
      required: [true, "Izina ry'umuti rirakenewe"],
      trim: true,
      uppercase: true,
    },
    genericName: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "antibiotic",
        "analgesic",
        "antihypertensive",
        "antidiabetic",
        "antimalarial",
        "antiviral",
        "antifungal",
        "vaccine",
        "vitamin",
        "other",
      ],
      required: [true, "Ubwoko bw'umuti burakenewe"],
    },
    form: {
      type: String,
      enum: ["tablet", "capsule", "syrup", "injection", "ointment", "drops", "inhaler", "other"],
      required: [true, "Uburyo bw'umuti burakenewe"],
    },
    strength: {
      type: String,
      required: [true, "Ubushobozi bw'umuti burakenewe"],
    },
    manufacturer: {
      type: String,
      required: [true, "Uwakora umuti arakenewe"],
    },
    batchNumber: {
      type: String,
      required: [true, "Batch number irakenewe"],
    },
    quantityInStock: {
      type: Number,
      required: true,
      default: 0,
    },
    unitPrice: {
      type: Number,
      required: [true, "Igiciro k'umuti girakenewe"],
    },
    sellingPrice: {
      type: Number,
      required: [true, "Igiciro cyo kugurisha girakenewe"],
    },
    expiryDate: {
      type: Date,
      required: [true, "Itariki y'impera y'umuti irakenewe"],
    },
    manufacturingDate: {
      type: Date,
      required: [true, "Itariki y'uko umuti wakozwe irakenewe"],
    },
    location: {
      shelf: { type: String },
      rack: { type: String },
      bin: { type: String },
    },
    reorderLevel: {
      type: Number,
      default: 50,
    },
    maximumStock: {
      type: Number,
      default: 500,
    },
    prescriptionRequired: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ["available", "low_stock", "out_of_stock", "expired", "discontinued"],
      default: "available",
    },
    description: {
      type: String,
    },
    sideEffects: [String],
    indications: [String],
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

// Generate unique medicine ID
medicineSchema.pre("save", async function (next) {
  if (!this.medicineId) {
    const prefix = this.category.substring(0, 3).toUpperCase();
    const count = await mongoose.model("Medicine").countDocuments();
    this.medicineId = `${prefix}${(count + 1).toString().padStart(5, "0")}`;
  }
  next();
});

// Check if expired
medicineSchema.methods.isExpired = function () {
  return new Date() > this.expiryDate;
};

// Update status
medicineSchema.methods.updateStatus = async function () {
  if (this.isExpired()) {
    this.status = "expired";
  } else if (this.quantityInStock <= 0) {
    this.status = "out_of_stock";
  } else if (this.quantityInStock <= this.reorderLevel) {
    this.status = "low_stock";
  } else {
    this.status = "available";
  }
  return await this.save();
};

// Reduce stock
medicineSchema.methods.reduceStock = async function (quantity) {
  if (this.quantityInStock < quantity) {
    throw new Error(`Insufficient stock. Only ${this.quantityInStock} available`);
  }
  this.quantityInStock -= quantity;
  await this.updateStatus();
  return this.quantityInStock;
};

// Add stock
medicineSchema.methods.addStock = async function (quantity) {
  this.quantityInStock += quantity;
  await this.updateStatus();
  return this.quantityInStock;
};

const Medicine = mongoose.model("Medicine", medicineSchema);

export default Medicine;