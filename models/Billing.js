import mongoose from "mongoose";

const billingSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      unique: true,
      required: [true, "Invoice number irakenewe"],
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Umurwayi arakenewe"],
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
    },
    services: [
      {
        serviceId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Service",
          required: true,
        },
        serviceName: {
          type: String,
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          default: 1,
        },
        unitPrice: {
          type: Number,
          required: true,
        },
        discount: {
          type: Number,
          default: 0,
        },
        totalPrice: {
          type: Number,
          required: true,
        },
      },
    ],
    medicines: [
      {
        medicineId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Medicine",
          required: true,
        },
        medicineName: {
          type: String,
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
        },
        unitPrice: {
          type: Number,
          required: true,
        },
        totalPrice: {
          type: Number,
          required: true,
        },
      },
    ],
    subtotal: {
      type: Number,
      required: true,
    },
    tax: {
      type: Number,
      default: 0,
    },
    taxPercentage: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    amountPaid: {
      type: Number,
      default: 0,
    },
    balance: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "partial", "paid", "refunded", "overdue"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "mobile_money", "bank_transfer", "insurance", "credit", "other"],
    },
    paymentDate: {
      type: Date,
    },
    paymentReference: {
      type: String,
    },
    insuranceProvider: {
      type: String,
    },
    insurancePolicyNumber: {
      type: String,
    },
    insuranceCoverageAmount: {
      type: Number,
      default: 0,
    },
    billingDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
    },
    notes: {
      type: String,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "cancelled", "refunded"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Generate unique invoice number mbere yo kubika
billingSchema.pre("save", async function (next) {
  if (!this.invoiceNumber) {
    const year = new Date().getFullYear();
    const month = (new Date().getMonth() + 1).toString().padStart(2, "0");
    const count = await mongoose.model("Billing").countDocuments();
    this.invoiceNumber = `INV${year}${month}${(count + 1).toString().padStart(5, "0")}`;
  }
  next();
});

// Calculate totals before saving
billingSchema.pre("save", function (next) {
  // Calculate services total
  let servicesTotal = 0;
  if (this.services && this.services.length > 0) {
    servicesTotal = this.services.reduce((sum, service) => sum + service.totalPrice, 0);
  }

  // Calculate medicines total
  let medicinesTotal = 0;
  if (this.medicines && this.medicines.length > 0) {
    medicinesTotal = this.medicines.reduce((sum, medicine) => sum + medicine.totalPrice, 0);
  }

  // Subtotal
  this.subtotal = servicesTotal + medicinesTotal;

  // Tax amount
  const taxAmount = (this.subtotal * this.taxPercentage) / 100;
  this.tax = taxAmount;

  // Total amount after tax and discount
  let total = this.subtotal + this.tax - this.discount;
  this.totalAmount = total < 0 ? 0 : total;

  // Calculate balance
  this.balance = this.totalAmount - this.amountPaid;

  // Determine payment status based on balance
  if (this.balance <= 0) {
    this.paymentStatus = "paid";
  } else if (this.amountPaid > 0 && this.balance > 0) {
    this.paymentStatus = "partial";
  } else if (this.balance > 0 && this.dueDate && new Date() > this.dueDate) {
    this.paymentStatus = "overdue";
  } else {
    this.paymentStatus = "pending";
  }

  next();
});

// Make payment
billingSchema.methods.makePayment = async function (amount, method, reference) {
  this.amountPaid += amount;
  this.paymentMethod = method;
  this.paymentReference = reference;
  this.paymentDate = new Date();
  
  this.balance = this.totalAmount - this.amountPaid;
  
  if (this.balance <= 0) {
    this.paymentStatus = "paid";
  } else {
    this.paymentStatus = "partial";
  }
  
  return await this.save();
};

// Apply discount to entire bill
billingSchema.methods.applyDiscount = async function (discountAmount) {
  if (discountAmount < 0) {
    throw new Error("Discount cannot be negative");
  }
  if (discountAmount > this.totalAmount) {
    throw new Error("Discount cannot exceed total amount");
  }
  this.discount = discountAmount;
  return await this.save();
};

// Cancel invoice
billingSchema.methods.cancel = async function (reason) {
  this.status = "cancelled";
  this.notes = reason;
  return await this.save();
};

// Get invoice summary
billingSchema.methods.getInvoiceSummary = function () {
  return {
    invoiceNumber: this.invoiceNumber,
    billingDate: this.billingDate,
    dueDate: this.dueDate,
    patientId: this.patientId,
    services: this.services,
    medicines: this.medicines,
    subtotal: this.subtotal,
    tax: this.tax,
    discount: this.discount,
    totalAmount: this.totalAmount,
    amountPaid: this.amountPaid,
    balance: this.balance,
    paymentStatus: this.paymentStatus,
  };
};

const Billing = mongoose.model("Billing", billingSchema);

export default Billing;