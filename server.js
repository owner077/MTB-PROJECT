import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import morgan from "morgan";
import connectDB from "./config/db.js";

// Import routes
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import medicineRoutes from "./routes/medicineRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import labRoutes from "./routes/labRoutes.js";
import billingRoutes from "./routes/billingRoutes.js";

// Import error middleware
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

// Load environment variables
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(morgan("dev"));

// Test route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "MTB Hospital API is running...",
    version: "1.0.0",
    endpoints: {
      auth: "/api/auth",
      users: "/api/users",
      patients: "/api/patients",
      medicines: "/api/medicines",
      services: "/api/services",
      lab: "/api/lab",
      billing: "/api/billing",
    },
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/medicines", medicineRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/lab", labRoutes);
app.use("/api/billing", billingRoutes);

// Error handling (MUST be last)
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(` Server running on port ${PORT}`);
  console.log(` API: http://localhost:${PORT}`);
  console.log(` Auth: http://localhost:${PORT}/api/auth`);
  console.log(` Users: http://localhost:${PORT}/api/users`);
  console.log(` Patients: http://localhost:${PORT}/api/patients`);
  console.log(` Medicines: http://localhost:${PORT}/api/medicines`);
  console.log(` Services: http://localhost:${PORT}/api/services`);
  console.log(` Lab: http://localhost:${PORT}/api/lab`);
  console.log(` Billing: http://localhost:${PORT}/api/billing`);
});