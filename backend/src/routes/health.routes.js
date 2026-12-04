import { Router } from "express";
import { prisma } from "../config/prisma.js";

const router = Router();

router.get("/health", async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        return res.status(200).json({
            success: true,
            status: "healthy",
            service: "SearchForge API",
            database: "connected",
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error("Health check failed:", error);

        return res.status(503).json({
            success: false,
            status: "unhealthy",
            service: "SearchForge API",
            database: "disconnected",
            timestamp: new Date().toISOString()
        });
    }
});

export default router;