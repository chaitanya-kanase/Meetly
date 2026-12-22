import Meeting from "../models/meeting.model.js";
import MeetingParticipant from "../models/meetingParticipant.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";

import {
    MEETING_STATUS,
    PARTICIPANT_ROLE
} from "../constants.js";

import { randomBytes } from "node:crypto";
import mongoose from "mongoose";


const generateMeetingCode = () => {
    const code = randomBytes(6).toString("hex");

    return code.match(/.{4}/g).join("-");
};

const createMeeting = async (host_id, title = "Untitled Meeting") => {
    if (typeof title !== "string" || !title.trim() || title.trim().length > 100) {
        throw new ApiError(400, "Invalid meeting title");
    }

    if (!mongoose.isObjectIdOrHexString(host_id)) {
        throw new ApiError(400, "Valid hostId is required");
    }

    for (let attemp = 0; attemp < 3; attemp++) {
        const meeting_code = generateMeetingCode();
        try {
            return await mongoose.connection.transaction(async (session) => {
                const [meeting] = await Meeting.create(
                    [{
                        host_id,
                        title,
                        status: MEETING_STATUS.CREATED,
                        meeting_code

                    }],
                    { session }
                );

                await MeetingParticipant.create(
                    [{
                        meetingId: meeting._id,
                        userId: host_id,
                        role: PARTICIPANT_ROLE.HOST
                    }],
                    { session }
                );

                return meeting;
            });

        } catch (error) {
            if (error.code === 11000 && error.keyPattern?.meetingCode) {
                continue;
            }

            throw error;
        }
    }

    throw new ApiError(500, "Unable to generate unique meeting code");
}

const startMeeting = async (meetingCode, userId) => {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Enter a valid user Id");
    }

    if (!meetingCode) {
        throw new ApiError(400, "Meeting code is Invalid");
    }

    if (
        typeof meetingCode !== "string" ||
        !/^[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}$/i.test(meetingCode)
    ) {
        throw new ApiError(400, "Invalid meeting code");
    }

    const meeting = await Meeting.findOne({ meeting_code: meetingCode })

    if (!meeting) {
        throw new ApiError(404, "Meeting does not exist");
    }

    if (!meeting.host_id.equals(userId)) {
        throw new ApiError(403, "Only the host can start the meeting");

    }

    if (meeting.status !== MEETING_STATUS.CREATED) {
        throw new ApiError(409, "Meeting has already started or ended");
    }

    const updatedMeeting = await Meeting.findOneAndUpdate(
        {
            _id: meeting._id,
            host_id: userId,
            status: MEETING_STATUS.CREATED
        },
        {
            $set: {
                status: MEETING_STATUS.ACTIVE,
                startedAt: new Date()
            }
        },
        { new: true }
    );
    if (!updatedMeeting) {
        throw new ApiError(409, "Meeting status has changed");
    }
    return updatedMeeting;
}

const joinMeeting = async (meeting_code, userId) => {

    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Invalid user ID");
    }

    if (
        typeof meeting_code !== "string" ||
        !/^[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}$/i.test(meeting_code)
    ) {
        throw new ApiError(400, "Invalid meeting code");
    }

    return await mongoose.connection.transaction(async (session) => {

        const meeting = await Meeting.findOneAndUpdate(
            {
                meeting_code: meeting_code.toLowerCase(),
                status: MEETING_STATUS.ACTIVE
            },
            {
                $inc: {
                    membershipVersion: 1
                }
            },
            {
                new: true,
                session
            }
        );

        if (!meeting) {

            const existingMeeting = await Meeting.exists({
                meeting_code: meeting_code.toLowerCase()
            }).session(session);

            if (!existingMeeting) {
                throw new ApiError(404, "Meeting does not exist");
            }

            throw new ApiError(409, "Meeting is not active");
        }

        const existingParticipant = await MeetingParticipant.findOne({
            meetingId: meeting._id,
            userId
        }).session(session);

        // Participant has already joined
        if (
            existingParticipant &&
            existingParticipant.joinedAt !== null &&
            existingParticipant.leftAt === null
        ) {
            return existingParticipant;
        }

        // First join or rejoining after leaving
        const participant = await MeetingParticipant.findOneAndUpdate(
            {
                meetingId: meeting._id,
                userId
            },
            {
                $set: {
                    joinedAt: new Date(),
                    leftAt: null
                },
                $setOnInsert: {
                    role: meeting.host_id.equals(userId)
                        ? PARTICIPANT_ROLE.HOST
                        : PARTICIPANT_ROLE.PARTICIPANT
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                session
            }
        );

        return participant;
    });
};

const leaveMeeting = async (meeting_code, userId) => {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Enter a valid user Id");
    }

    if (
        typeof meeting_code !== "string" ||
        !/^[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}$/i.test(meeting_code)
    ) {
        throw new ApiError(400, "Invalid meeting code");
    }

    const meeting = await Meeting.findOne({ meeting_code });


    if (!meeting) {
        throw new ApiError(404, "Meeting does not exist");
    }

    if (meeting.status !== MEETING_STATUS.ACTIVE) {
        throw new ApiError(409, "Meeting has not started");
    }

    const meetingParticipant = await MeetingParticipant.findOneAndUpdate(
        {
            meetingId: meeting._id,
            userId: userId,
            joinedAt: { $ne: null },
            leftAt: null
        },
        {
            $set: {
                leftAt: new Date()
            }
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (!meetingParticipant) {
        throw new ApiError(409, "Participant is not currently in the meeting.")
    }

    return meetingParticipant;
}

const endMeeting = async (meeting_code, userId) => {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Enter a valid user Id");
    }

    if (
        typeof meeting_code !== "string" ||
        !/^[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}$/i.test(meeting_code)
    ) {
        throw new ApiError(400, "Invalid meeting code");
    }

    return await mongoose.connection.transaction(async (session) => {
        const meeting = await Meeting.findOne({
            meeting_code: meeting_code.toLowerCase()
        }).session(session);

        if (!meeting) {
            throw new ApiError(404, "Meeting does not exist");
        }

        if (!meeting.host_id.equals(userId)) {
            throw new ApiError(403, "Only the host can end the meeting");
        }

        if (meeting.status !== MEETING_STATUS.ACTIVE) {
            throw new ApiError(409, "Meeting is not active");
        }

        const endAt = new Date();

        const updatedMeeting = await Meeting.findOneAndUpdate(
            {
                _id: meeting._id,
                host_id: userId,
                status: MEETING_STATUS.ACTIVE
            },

            {
                $set: {
                    status: MEETING_STATUS.ENDED,
                    endedAt: endAt
                }
            },

            {
                new: true,
                runValidators: true,
                session: session
            }
        );

        if (!updatedMeeting) {
            throw new ApiError(409, "Meeting Status is changed.")
        }

        const participants = await MeetingParticipant.updateMany(
            {
                meetingId: meeting._id,
                joinedAt: { $ne: null },
                leftAt: null
            },

            {
                $set: {
                    leftAt: endAt
                }
            },
            {
                runValidators: true,
                session: session
            }
        );

        return {
            meeting: updatedMeeting,
            participantsDisconnected: participants.modifiedCount
        };
    })

}

const getMeetingDetails = async (meeting_code, userId) => {
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Enter a valid user Id");
    }

    if (
        typeof meeting_code !== "string" ||
        !/^[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}$/i.test(meeting_code)
    ) {
        throw new ApiError(400, "Invalid meeting code");
    }

    const meeting = await Meeting.findOne({ meeting_code: meeting_code })

    if (!meeting) {
        throw new ApiError(404, "Meeting does not exist");
    }

    const isHost = meeting.host_id.equals(userId);

    const isParticipants = await MeetingParticipant.exists({
        meetingId: meeting._id,
        userId
    })

    if (!isHost && !isParticipants) {
        throw new ApiError(403, "You are not participant of this meeting.");
    }

    await meeting.populate("host_id", "fullName userName");

    const participants = await MeetingParticipant.find({
        meetingId: meeting._id
    }).populate("userId", "fullname username");

    const totalParticipants = participants.length;

    const activeParticipants =
        meeting.status === MEETING_STATUS.ACTIVE
            ? participants.filter(
                (participant) =>
                    participant.joinedAt !== null &&
                    participant.leftAt === null
            ).length
            : 0;

    return{
        meeting,
        participants,
        totalParticipants,
        activeParticipants
    }

}

const getMeetingHistory = async (
    userId,
    page = 1,
    limit = 10,
    status
) => {

    // Validate user ID
    if (!mongoose.isObjectIdOrHexString(userId)) {
        throw new ApiError(400, "Invalid user ID");
    }

    // Validate pagination parameters
    if (
        !["string", "number"].includes(typeof page) ||
        !["string", "number"].includes(typeof limit)
    ) {
        throw new ApiError(400, "Invalid pagination parameters");
    }

    page = Number(page);
    limit = Number(limit);

    if (!Number.isSafeInteger(page) || page < 1) {
        throw new ApiError(400, "Invalid page number");
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new ApiError(400, "Limit must be between 1 and 50");
    }

    // Validate meeting status
    if (
        status !== undefined &&
        !Object.values(MEETING_STATUS).includes(status)
    ) {
        throw new ApiError(400, "Invalid meeting status");
    }

    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
        throw new ApiError(400, "Page number is too large");
    }

    const pipeline = [

        // Find meetings associated with the user
        {
            $match: {
                userId: new mongoose.Types.ObjectId(userId)
            }
        },

        // Retrieve meeting details
        {
            $lookup: {
                from: Meeting.collection.name,
                localField: "meetingId",
                foreignField: "_id",
                as: "meeting"
            }
        },

        // Convert meeting array into an object
        {
            $unwind: "$meeting"
        }
    ];

    // Apply optional status filter
    if (status !== undefined) {
        pipeline.push({
            $match: {
                "meeting.status": status
            }
        });
    }

    pipeline.push(

        // Sort newest meetings first
        {
            $sort: {
                "meeting.createdAt": -1,
                "meeting._id": -1
            }
        },

        // Retrieve records and total count
        {
            $facet: {

                meetings: [
                    {
                        $skip: skip
                    },
                    {
                        $limit: limit
                    },

                    // Retrieve host details
                    {
                        $lookup: {
                            from: User.collection.name,
                            localField: "meeting.host_id",
                            foreignField: "_id",
                            as: "host"
                        }
                    },

                    {
                        $unwind: {
                            path: "$host",
                            preserveNullAndEmptyArrays: true
                        }
                    },

                    // Select required response fields
                    {
                        $project: {
                            _id: 0,
                            meetingId: "$meeting._id",
                            meeting_code: "$meeting.meeting_code",
                            title: "$meeting.title",
                            status: "$meeting.status",
                            startedAt: "$meeting.startedAt",
                            endedAt: "$meeting.endedAt",
                            createdAt: "$meeting.createdAt",

                            role: 1,
                            joinedAt: 1,
                            leftAt: 1,

                            host: {
                                _id: "$host._id",
                                fullName: "$host.fullName",
                                userName: "$host.userName"
                            }
                        }
                    }
                ],

                totalCount: [
                    {
                        $count: "count"
                    }
                ]
            }
        }
    );

    const [result] = await MeetingParticipant.aggregate(pipeline);

    const meetings = result?.meetings || [];

    const totalMeetings = result?.totalCount?.[0]?.count || 0;

    const totalPages = Math.ceil(totalMeetings / limit);

    return {
        meetings,
        pagination: {
            totalMeetings,
            currentPage: page,
            totalPages,
            limit,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1 && totalMeetings > 0
        }
    };
};
export { createMeeting, startMeeting, joinMeeting, leaveMeeting, endMeeting, getMeetingDetails, getMeetingHistory }
