import { User } from "../models/user.model.js"
import { ApiError } from "../utils/ApiError.js"
import { createHash } from "node:crypto";
import jwt from "jsonwebtoken"

const register = async (fullName, userName, email, password) => {
    if (
        [userName, fullName, password, email].some((field) => typeof field !== "string" || field?.trim() === "")
    ) {
        throw new ApiError(400, "All Fields are required")
    }

    if (!/^[a-z0-9_]{3,30}$/.test(userName)) {
        throw new ApiError(400, "Invalid userName");
    }


    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ApiError(400, "Invalid email address");
    }

    if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
        throw new ApiError(400, "Invalid password length");
    }

    const existedUser = await User.findOne({
        $or: [{ userName }, { email }]
    });

    if (existedUser) {
        throw new ApiError(409, "This userName or email already exists ")
    }

    const user = await User.create({
        userName,
        email,
        fullName,
        password
    })

    return {
        _id: user._id,
        fullName: user.fullName,
        userName: user.userName,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

const generateAccessAndRefreshToken = async (userId) => {
    const user = await User.findById(userId)

    const accessToken = user.generateAccessToken()
    const refreshToken = user.generateRefreshToken()

    user.refreshToken = createHash("sha256")
        .update(refreshToken)
        .digest("hex");

    await user.save({ validateBeforeSave: false })

    return { accessToken, refreshToken }
}


const login = async (email, userName, password) => {

    const conditions = [];

    if (typeof email === "string" && email.trim()) {
        conditions.push({ email });
    }

    if (typeof userName === "string" && userName.trim()) {
        conditions.push({ userName });
    }

    if (
        conditions.length === 0 ||
        typeof password !== "string" ||
        password.trim() === "" ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw new ApiError(400, "Valid credentials are required");
    }

    const user = await User.findOne({
        $or: conditions
    }).select("+password");


    if (!user) {
        throw new ApiError(401, "Invalid login credentials");
    }

    const isUserValid = await user.isPasswordMatched(password);

    if (!isUserValid) {
        throw new ApiError(401, "Invalid login credentials");
    }

    const { accessToken, refreshToken } =
        await generateAccessAndRefreshToken(user._id);

    const loggedUser = await User.findById(user._id)
        .select("-password -refreshToken");

    if (!loggedUser) {
        throw new ApiError(401, "Invalid login credentials");
    }

    return {
        loggedUser,
        accessToken,
        refreshToken
    };
};

const logout = async (userId) => {
    const user = await User.findByIdAndUpdate(
        userId,
        {
            $unset: {
                refreshToken: 1
            }
        },
        {
            new: true
        }
    )

    if (!user) {
        throw new ApiError(400, "User not Found")
    }
}

const rotateRefreshToken = async (incomingRefreshToken) => {
    if (!incomingRefreshToken) {
        throw new ApiError(401, "Refresh token is required");
    }

    // console.log(incomingRefreshToken);

    const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);


    if (!decodedToken) {
        throw new ApiError(404, "Refresh token not exist");
    }

    const incomingTokenHash = createHash("sha256")
        .update(incomingRefreshToken)
        .digest("hex");

    const user = await User.findOne({
        _id: decodedToken._id,
        refreshToken: incomingTokenHash
    });

    if (!user) {
        throw new ApiError(401, "Invalid refresh Token");
    }

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    const newTokenHash = createHash("sha256")
        .update(refreshToken)
        .digest("hex");

    const updatedUser = await User.findOneAndUpdate(
        {
            _id: user._id,
            refreshToken: incomingTokenHash
        },
        {
            $set: {
                refreshToken: newTokenHash
            }
        }
    );

    if (!updatedUser) {
        throw new ApiError(401, "Refresh token is invalid or already used");
    }

    return { accessToken, refreshToken };
}

export { register, login, logout,rotateRefreshToken };
