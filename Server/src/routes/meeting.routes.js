import { Router } from "express";

import {
    createMeetingController,
    startMeetingController,
    endMeetingController,
    joinMeetingController,
    leaveMeetingController,
    getMeetingDetailsController,
    getMeetingHistoryController
} from "../controllers/meeting.controller.js";

import { verifyjwt } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyjwt);

router.route("/").post(createMeetingController);

router.route("/history").get(getMeetingHistoryController);

router.route("/:meeting_code").get(getMeetingDetailsController);

router.route("/:meeting_code/start").post(startMeetingController);

router.route("/:meeting_code/end").post(endMeetingController);

router.route("/:meeting_code/join").post(joinMeetingController);

router.route("/:meeting_code/leave").post(leaveMeetingController);

export default router;