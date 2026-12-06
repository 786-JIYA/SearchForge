import { prisma } from "../config/prisma.js";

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