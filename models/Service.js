import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    serviceId: {
      type: String,
      unique: true,
      required: [true, "Service ID irakenewe"],
    },
    name: {
      type: String,
      required: [true, "Izina rya serivisi rirakenewe"],
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      required: [true, "Ibisobanuro bya serivisi birakenewe"],
    },
    category: {
      type: String,
      enum: [
        "consultation",
        "laboratory",
        "radiology",
        "surgery",
        "emergency",
        "inpatient",
        "outpatient",
        "maternity",
        "dental",
        "physiotherapy",
        "vaccination",
        "ambulance",
        "other",
      ],
      required: [true, "Ubwoko bwa serivisi burakenewe"],
    },
    department: {
      type: String,
      enum: [
        "general",
        "pediatrics",
        "cardiology",
        "neurology",
        "orthopedics",
        "gynecology",
        "ophthalmology",
        "ent",
        "dermatology",
        "psychiatry",
        "emergency",
        "radiology",
        "laboratory",
        "pharmacy",
      ],
      required: [true, "Ishami rikora serivisi rirakenewe"],
    },
    price: {
      type: Number,
      required: [true, "Igiciro cya serivisi girakenewe"],
    },
    duration: {
      type: Number,
      default: 30,
    },
    requiresDoctor: {
      type: Boolean,
      default: false,
    },
    requiresReferral: {
      type: Boolean,
      default: false,
    },
    requiresAppointment: {
      type: Boolean,
      default: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    preparationInstructions: {
      type: String,
    },
    followUpRequired: {
      type: Boolean,
      default: false,
    },
    followUpDays: {
      type: Number,
      default: 0,
    },
    discountPercentage: {
      type: Number,
      default: 0,
    },
    insuranceCoverage: {
      type: Boolean,
      default: false,
    },
    insurancePercentage: {
      type: Number,
      default: 0,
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

// Generate unique service ID
serviceSchema.pre("save", async function (next) {
  if (!this.serviceId) {
    const prefix = this.category.substring(0, 3).toUpperCase();
    const count = await mongoose.model("Service").countDocuments();
    this.serviceId = `${prefix}${(count + 1).toString().padStart(4, "0")}`;
  }
  next();
});

// Calculate final price after discount
serviceSchema.methods.getFinalPrice = function () {
  const discountAmount = (this.price * this.discountPercentage) / 100;
  const finalPrice = this.price - discountAmount;
  return finalPrice < 0 ? 0 : finalPrice;
};

// Get insurance covered amount
serviceSchema.methods.getInsuranceAmount = function () {
  if (!this.insuranceCoverage) return 0;
  const finalPrice = this.getFinalPrice();
  return (finalPrice * this.insurancePercentage) / 100;
};

// Get patient payable amount
serviceSchema.methods.getPatientPayable = function () {
  const finalPrice = this.getFinalPrice();
  const insuranceAmount = this.getInsuranceAmount();
  const payable = finalPrice - insuranceAmount;
  return payable < 0 ? 0 : payable;
};

// Toggle service availability
serviceSchema.methods.toggleAvailability = async function () {
  this.isAvailable = !this.isAvailable;
  return await this.save();
};

// Apply discount
serviceSchema.methods.applyDiscount = async function (percentage) {
  if (percentage < 0 || percentage > 100) {
    throw new Error("Discount percentage must be between 0 and 100");
  }
  this.discountPercentage = percentage;
  return await this.save();
};

const Service = mongoose.model("Service", serviceSchema);

export default Service;