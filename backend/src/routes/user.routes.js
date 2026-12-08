import { Router } from "express";
import {
    getUsers,
    registerUser,
    verifyEmail,
    loginUser,
    logoutUser,
    logoutAllUsers,
    forgotPassword,
    resetPassword,
} from "../controllers/user.controller.js";

import {
    authenticateUser
} from "../middleware/auth.middleware.js"

const router = Router();


router.get("/users", authenticateUser, getUsers);
router.post("/auth/register", registerUser);
router.get("/auth/verify-email", verifyEmail);
router.post("/auth/login", loginUser);
router.post("/auth/logout", authenticateUser, logoutUser);
router.post("/auth/logout-all", authenticateUser, logoutAllUsers);
router.post("/auth/forgot-password", forgotPassword);
router.post("/auth/reset-password", resetPassword);

export default router;
