import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { createMeeting,startMeeting,endMeeting,joinMeeting,leaveMeeting,getMeetingDetails,getMeetingHistory } from "../services/meeting.service.js";

const createMeetingController = asyncHandler(async(req,res)=>{
    const { title } = req.body;

    const meeting = await createMeeting(req.user._id,title);

    return res.status(201).json(
        new ApiResponse(201,meeting,"Meeting Created Sucessfully.")
    );
})

const startMeetingController = asyncHandler(async(req,res)=>{
    const { meeting_code } = req.params;

    const meeting = await startMeeting(meeting_code,req.user._id);

    return res.status(200).json(
        new ApiResponse(200,meeting,"Meeting started successfully.")
    )
})

const joinMeetingController = asyncHandler(async(req,res)=>{
     const { meeting_code } = req.params;

    const meeting = await joinMeeting(meeting_code,req.user._id);

    return res.status(200).json(
        new ApiResponse(200,meeting,"Meeting joined successfully.")
    )
})

const leaveMeetingController = asyncHandler(async(req,res)=>{
     const { meeting_code } = req.params;

    const meeting = await leaveMeeting(meeting_code,req.user._id);

    return res.status(200).json(
        new ApiResponse(200,meeting,"Meeting leave successfully.")
    )
})

const endMeetingController = asyncHandler(async(req,res)=>{
     const { meeting_code } = req.params;

    const meeting = await endMeeting(meeting_code,req.user._id);

    return res.status(200).json(
        new ApiResponse(200,meeting,"Meeting ended successfully.")
    )
})

const getMeetingDetailsController = asyncHandler(async(req,res)=>{
     const { meeting_code } = req.params;

    const meeting = await getMeetingDetails(meeting_code,req.user._id);

    return res.status(200).json(
        new ApiResponse(200,meeting,"Meeting details fetched successfully.")
    )
})

const getMeetingHistoryController = asyncHandler(async(req,res)=>{
    const { page, limit, status } = req.query;

    const meeting = await getMeetingHistory(req.user._id,page,limit,status);

    return res.status(200).json(
        new ApiResponse(200,meeting,"History fetched successfully.")
    )
})

export {createMeetingController,startMeetingController,joinMeetingController,leaveMeetingController,endMeetingController,getMeetingDetailsController,getMeetingHistoryController}
