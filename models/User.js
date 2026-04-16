import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Izina rirakenewe"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email irakenewe"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        "Email ntayo ikwiye",
      ],
    },
    password: {
      type: String,
      required: [true, "Ijambobanga rirakenewe"],
      minlength: [6, "Ijambobanga rigomba kuba nibura inyuguti 6"],
    },
    role: {
      type: String,
      enum: ["admin", "doctor", "nurse", "pharmacist", "receptionist"],
      default: "receptionist",
    },
    department: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Telefone irakenewe"],
    },
    address: {
      type: String,
    },
    profileImage: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true, // Iyongeraho createdAt na updatedAt
  }
);

// Hash password mbere yo kubika
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Method yo kugereranya password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;