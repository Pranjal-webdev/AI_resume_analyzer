import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import { PDFParse } from "pdf-parse";
import { GoogleGenAI } from "@google/genai";
import User from "./models/User.js";
import jwt from "jsonwebtoken";
import authMiddleware from "./middleware/authMiddleware.js";
import nodemailer from "nodemailer";
import crypto from "crypto";
import Analysis from "./models/Analysis.js";
import mongoose from "mongoose";
import dns from "dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const app = express();

app.use(cors());
app.use(express.json());

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB Connected Successfully!");
  } catch (error) {
    console.error("MongoDB Connection Error:", error.message);
    process.exit(1);
  }
};


app.get("/", (req, res) => {
  res.json({
    message: "AI Resume Analyzer API is running!",
  });
});


app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "All fields are required.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "Account created successfully!",
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
      },
    });

  } catch (error) {
    console.error("Signup Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered.",
      });
    }

    res.status(500).json({
      message: "Registration failed. Please try again.",
    });
  }
});


app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {
    console.error("Login Error:", error);

    res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});



app.get("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password -passwordResetToken -passwordResetExpires -resetPasswordToken -resetPasswordExpires");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      message: "Profile fetched successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });

  } catch (error) {
    console.error("Profile Fetch Error:", error);

    res.status(500).json({
      message: "Unable to fetch profile",
    });
  }
});


app.put("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        message: "Name and email are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.userId },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        name: name.trim(),
        email: normalizedEmail,
      },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    res.status(200).json({
      message: "Profile updated successfully!",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });

  } catch (error) {
    console.error("Profile Update Error:", error);

    res.status(500).json({
      message: "Unable to update profile.",
    });
  }
});


const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed."));
    }
  },
});

app.get("/", (req, res) => {
  res.json({ message: "AI Resume Analyzer API is running!" });
});

app.post("/api/resume/upload", authMiddleware, upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a PDF resume.",
      });
    }

    const parser = new PDFParse({
      data: req.file.buffer,
    });

    const pdfData = await parser.getText();
    const resumeText = pdfData.text.trim();

    await parser.destroy();
    if (!resumeText) {
      return res.status(400).json({
        message: "No readable text found in the PDF.",
      });
    }

    res.json({
      message: "Resume uploaded and text extracted successfully!",
      fileName: req.file.originalname,
      text: resumeText,
    });
  } catch (error) {
    console.error("Resume extraction error:", error);

    res.status(500).json({
      message: "Could not extract text from this PDF.",
    });
  }
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      message: "Resume must be smaller than 5 MB.",
    });
  }

  if (err.message === "Only PDF files are allowed.") {
    return res.status(400).json({ message: err.message });
  }

  next(err);
});

app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.json({
        message: "If the email is registered, a reset link will be sent.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.passwordResetToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.passwordResetExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    const resetUrl =
      `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: user.email,
        subject: "Reset Your Resume Analyzer Password",
        html: `
                    <h2>Password Reset Request</h2>
                    <p>Click the link below to reset your password.</p>
                    <a href="${resetUrl}">Reset Password</a>
                    <p>This link expires in 15 minutes.</p>
                `,
      });
    } catch (emailError) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save();

      throw emailError;
    }

    return res.json({
      message: "If the email is registered, a reset link will be sent.",
    });

  } catch (error) {
    console.error("Forgot Password Error:", error);

    return res.status(500).json({
      message: "Unable to process password reset request.",
    });
  }
});


app.post("/api/auth/reset-password/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long.",
      });
    }
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or expired.",
      });
    }
    const hashedPassword = await bcrypt.hash(password, 10);

    user.password = hashedPassword;

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    return res.json({
      message: "Password reset successful. Please login.",
    });

  } catch (error) {
    console.error("Reset Password Error:", error);

    return res.status(500).json({
      message: "Unable to reset password.",
    });
  }
});



app.post("/api/resume/analyze", authMiddleware, async (req, res) => {
  try {
    const { resumeText, jobDescription } = req.body;

    if (!resumeText || !jobDescription) {
      return res.status(400).json({
        message: "Resume text and job description are required.",
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `
Analyze this resume against the job description.

Resume:
${resumeText}

Job Description:
${jobDescription}

Return only valid JSON in this format:
{
  "score": 75,
  "matchedSkills": ["React", "JavaScript"],
  "missingSkills": ["Docker"],
  "suggestions": [
    "Add measurable achievements to projects.",
    "Highlight relevant technical skills.",
    "Improve project descriptions."
  ]
}

Give a score between 0 and 100.
Do not invent qualifications or experience.
`,
      config: {
        responseMimeType: "application/json",
      },
    });

    const analysis = JSON.parse(response.text);

    res.json(analysis);
  } catch (error) {
    console.error("AI analysis error:", error);

    res.status(500).json({
      message: "Failed to analyze resume. Please try again.",
    });
  }
});


app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (!user) {
      return res.status(200).json({
        message: "If an account exists, a reset link has been sent.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

    await user.save();

    const resetLink = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Reset Your Resume Analyzer Password",
      html: `
                <h2>Password Reset Request</h2>
                <p>Click the button below to reset your password.</p>
                <a href="${resetLink}"
                   style="padding: 12px 20px; background: #2563eb;
                   color: white; text-decoration: none; border-radius: 5px;">
                   Reset Password
                </a>
                <p>This link will expire in 15 minutes.</p>
                <p>If you did not request this, please ignore this email.</p>
            `,
    });

    res.status(200).json({
      message: "If an account exists, a reset link has been sent.",
    });

  } catch (error) {
    console.error("Forgot Password Error:", error);

    res.status(500).json({
      message: "Unable to send reset email. Please try again.",
    });
  }
});

app.post("/api/auth/reset-password/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        message: "New password is required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Reset link is invalid or expired",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    user.password = hashedPassword;

    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;

    await user.save();

    res.status(200).json({
      message: "Password reset successfully. Please login.",
    });

  } catch (error) {
    console.error("Reset Password Error:", error);

    res.status(500).json({
      message: "Unable to reset password",
    });
  }
});


app.post("/api/resume/history", authMiddleware, async (req, res) => {
    try {
        const {
            fileName,
            jobDescription,
            analysis,
        } = req.body;

        if (!fileName || !jobDescription || !analysis) {
            return res.status(400).json({
                message: "Required analysis details are missing",
            });
        }

        const savedAnalysis = await Analysis.create({
            user: req.userId,
            fileName,
            jobDescription,
            score: analysis.score,
            matchedSkills: analysis.matchedSkills || [],
            missingSkills: analysis.missingSkills || [],
            suggestions: analysis.suggestions || [],
        });

        res.status(201).json({
            message: "Analysis saved successfully",
            analysis: savedAnalysis,
        });

    } catch (error) {
        console.error("Save History Error:", error);

        res.status(500).json({
            message: "Unable to save analysis",
        });
    }
});


app.get("/api/resume/history", authMiddleware, async (req, res) => {
    try {
        const history = await Analysis.find({
            user: req.userId,
        }).sort({ createdAt: -1 });

        res.status(200).json({
            message: "History fetched successfully",
            history,
        });

    } catch (error) {
        console.error("Fetch History Error:", error);

        res.status(500).json({
            message: "Unable to fetch history",
        });
    }
});


app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      message: "Resume must be smaller than 5 MB.",
    });
  }

  if (err.message === "Only PDF files are allowed.") {
    return res.status(400).json({
      message: err.message,
    });
  }

  console.error("Server Error:", err);

  res.status(500).json({
    message: "Something went wrong.",
  });
});


const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();