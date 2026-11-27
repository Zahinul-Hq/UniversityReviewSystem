import { Router } from "express";

import { eduVerificationRouter } from "./edu-verification/edu-verification.routes.js";
import { loginRouter } from "./login/login.routes.js";
import { passwordResetRouter } from "./password-reset/password-reset.routes.js";
import { signupRouter } from "./signup/signup.routes.js";

export const authRouter = Router();

authRouter.use("/", signupRouter);
authRouter.use("/", loginRouter);
authRouter.use("/", passwordResetRouter);
authRouter.use("/", eduVerificationRouter);
