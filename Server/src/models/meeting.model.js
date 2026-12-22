import mongoose from "mongoose";
import { MEETING_STATUS } from "../constants.js";

const meetingSchema = new mongoose.Schema({
    host_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
        default: "Untitled Meeting"

    },

    startedAt: {
        type: Date,
        default: null
    },

    endedAt: {
        type: Date,
        default: null
    },

    status: {
        type: String,
        required: true,
        enum: Object.values(MEETING_STATUS),
        default: MEETING_STATUS.CREATED
    },

    meeting_code: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },

    membershipVersion: {
        type: Number,
        default: 0
    }

}, { timestamps: true });

const Meeting = mongoose.model("Meeting", meetingSchema);

export default Meeting;