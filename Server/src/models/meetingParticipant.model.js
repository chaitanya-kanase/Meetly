import mongoose from "mongoose";
import { PARTICIPANT_ROLE } from "../constants.js";

const meetingParticipantSchema = new mongoose.Schema({
    meetingId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Meeting",
        required:true
    },

    userId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true,
        index:true
    },

    role:{
        type:String,
        enum:Object.values(PARTICIPANT_ROLE),
        default:PARTICIPANT_ROLE.PARTICIPANT,
        required : true
    },

    joinedAt:{
        type:Date,
        default:null
    },

    leftAt:{
        type:Date,
        default:null
    }
},{timestamps:true});

meetingParticipantSchema.index(
    { meetingId: 1, userId: 1 },
    { unique: true }
);


const MeetingParticipant = mongoose.model("MeetingParticipant",meetingParticipantSchema);

export default MeetingParticipant;