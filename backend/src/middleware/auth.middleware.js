
import { createHash } from "node:crypto";
import { prisma } from "../config/prisma.js";

export const authenticateUser = async (req, res, next) => {
    try {
        // 1. Read the Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        // 2. Extract the Bearer token
        const match = authHeader.match(/^Bearer\s+(\S+)$/i);

        if (!match) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format"
            });
        }

        const sessionToken = match[1];

        // 3. Hash the token before database lookup
        const tokenHash = createHash("sha256")
            .update(sessionToken)
            .digest("hex");

        // 4. Find the matching session
        const session = await prisma.session.findUnique({
            where: { tokenHash },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        platformRole: true,
                        accountStatus: true,
                        emailVerifiedAt: true
                    }
                }
            }
        });

        // 5. Validate session
        if (
            !session ||
            session.revokedAt ||
            session.replacedAt ||
            session.expiresAt <= new Date()
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired session"
            });
        }

        // 6. Check account status
        if (session.user.accountStatus !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active"
            });
        }

        // 7. Attach authenticated data to request
        req.user = session.user;
        req.session = {
            id: session.id,
            familyId: session.familyId
        };

        // 8. Continue to the route/controller
        next();

    } catch (error) {
        console.error("Authentication middleware failed:", error);

        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        });
    }
};
