
import { prisma } from "../config/prisma.js";
import bcrypt from "bcrypt";
import { randomBytes, createHash } from "node:crypto";

export const getUsers = async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                name: true,
                jobTitle: true,
                bio: true
            }
        });

        return res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });
    } catch (error) {
        console.error("Get users failed:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve users"
        });
    }
};

export const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // 1. Validate required fields and their types
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid name, email and password are required"
            });
        }

        // 2. Normalize input
        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // 3. Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        // 4. Validate password
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Password must not exceed 72 bytes"
            });
        }

        // 5. Check whether email already exists
        const existingUser = await prisma.user.findUnique({
            where: {
                email: normalizedEmail
            }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists"
            });
        }

        // 6. Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // 7. Generate a secure verification token
        const verificationToken = randomBytes(32).toString("hex");

        // Store only its SHA-256 hash
        const tokenHash = createHash("sha256")
            .update(verificationToken)
            .digest("hex");

        // Token expires after 24 hours
        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // 8. Create user and verification token atomically
        const user = await prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    name: normalizedName,
                    email: normalizedEmail,
                    passwordHash
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    platformRole: true,
                    accountStatus: true,
                    emailVerifiedAt: true,
                    createdAt: true
                }
            });

            await tx.emailVerificationToken.create({
                data: {
                    userId: newUser.id,
                    tokenHash,
                    expiresAt
                }
            });

            return newUser;
        });

        // 9. Development-only verification token
        if (process.env.NODE_ENV !== "production") {
            console.log(
                "Development verification token:",
                verificationToken
            );
        }

        return res.status(201).json({
            success: true,
            message: "Registration successful. Please verify your email.",
            data: {
                user
            }
        });
    } catch (error) {
        // Handle duplicate email even if concurrent requests race
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists"
            });
        }

        console.error("User registration failed:", error);

        return res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    }
};

export const verifyEmail = async (req, res) => {
    try {
        const { token } = req.query;

        // 1. Validate token input
        if (!token || typeof token !== "string") {
            return res.status(400).json({
                success: false,
                message: "Verification token is required"
            });
        }

        // 2. Hash the received token
        const tokenHash = createHash("sha256")
            .update(token)
            .digest("hex");

        // 3. Find the matching verification token
        const verificationToken =
            await prisma.emailVerificationToken.findUnique({
                where: {
                    tokenHash
                }
            });

        if (!verificationToken) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification token"
            });
        }

        // 4. Check whether token was already used or revoked
        if (
            verificationToken.usedAt ||
            verificationToken.revokedAt
        ) {
            return res.status(400).json({
                success: false,
                message: "Verification token is no longer valid"
            });
        }

        // 5. Check expiration
        if (verificationToken.expiresAt <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Verification token has expired"
            });
        }

        // 6. Verify email and consume token atomically
        await prisma.$transaction(async (tx) => {
            const result = await tx.emailVerificationToken.updateMany({
                where: {
                    id: verificationToken.id,
                    usedAt: null,
                    revokedAt: null,
                    expiresAt: {
                        gt: new Date()
                    }
                },
                data: {
                    usedAt: new Date()
                }
            });

            if (result.count !== 1) {
                throw new Error("VERIFICATION_TOKEN_INVALID");
            }

            await tx.user.update({
                where: {
                    id: verificationToken.userId
                },
                data: {
                    emailVerifiedAt: new Date()
                }
            });
        });

        return res.status(200).json({
            success: true,
            message: "Email verified successfully"
        });
    } catch (error) {
        if (error.message === "VERIFICATION_TOKEN_INVALID") {
            return res.status(400).json({
                success: false,
                message: "Verification token is no longer valid"
            });
        }

        console.error("Email verification failed:", error);

        return res.status(500).json({
            success: false,
            message: "Email verification failed"
        });
    }
};


export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // 1. Validate input
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        // 2. Normalize email
        const normalizedEmail = email.trim().toLowerCase();

        // 3. Find user
        const user = await prisma.user.findUnique({
            where: {
                email: normalizedEmail
            }
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // 4. Check email verification
        if (!user.emailVerifiedAt) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before logging in"
            });
        }

        // 5. Check account status
        if (user.accountStatus !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active"
            });
        }

        // 6. Verify password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // 7. Generate secure session token
        const sessionToken = randomBytes(32).toString("hex");

        const tokenHash = createHash("sha256")
            .update(sessionToken)
            .digest("hex");

        const expiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        );

        // 8. Create database session
        const session = await prisma.session.create({
            data: {
                userId: user.id,
                tokenHash,
                familyId: randomBytes(16).toString("hex"),
                expiresAt
            },
            select: {
                id: true,
                expiresAt: true
            }
        });

        // 9. Return login response
        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    platformRole: user.platformRole
                },
                session: {
                    id: session.id,
                    token: sessionToken,
                    expiresAt: session.expiresAt
                }
            }
        });

    } catch (error) {
        console.error("User login failed:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};


