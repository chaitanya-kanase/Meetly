import { Router } from "express";
import { registerUser,loginUser,getCurrentUser,logoutUser,refreshAccessToken } from "../controllers/user.controller.js";
import { verifyjwt } from "../middlewares/auth.middleware.js";

import { authLimiter } from "../middlewares/rateLimit.middleware.js";
const router = Router();

router.route("/register").post(authLimiter,registerUser);
router.route("/login").post(authLimiter,loginUser);
router.route("/get").get(verifyjwt,getCurrentUser);
router.route("/logout").post(verifyjwt,logoutUser);
router.route("/refresh-token").post(refreshAccessToken);

export default router;