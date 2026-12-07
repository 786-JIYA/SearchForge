import { Router } from "express";
import {
    getUsers,
    registerUser,
    verifyEmail,
    loginUser
} from "../controllers/user.controller.js";

const router = Router();

router.get("/users", getUsers);
router.post("/auth/register", registerUser);
router.get("/auth/verify-email", verifyEmail);
router.post("/auth/login", loginUser);

export default router;
