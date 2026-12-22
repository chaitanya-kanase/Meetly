import { register, login, logout, rotateRefreshToken } from "../services/auth.services.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const registerUser = asyncHandler(async (req, res) => {

    const { fullName, userName, email, password } = req.body;

    const user = await register(fullName, userName, email, password);

    return res.status(201).json(
        new ApiResponse(201, user, "User registered successfully")
    );
});

const loginUser = asyncHandler(async (req, res) => {

    const { email, userName, password } = req.body;

    const { loggedUser, accessToken, refreshToken } =
        await login(email, userName, password);

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    };

    return res.status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(200, loggedUser, "User logged in successfully")
        );
});

const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            req.user,
            "User Fetched Successfully"
        )
    )
})

const logoutUser = asyncHandler(async (req, res) => {
    await logout(req.user._id);

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production"
    };

    return res.status(200)
        .clearCookie("refreshToken", options)
        .clearCookie("accessToken", options)
        .json(
            new ApiResponse(200, {}, "User logged Out Successfully")
        )

})

const refreshAccessToken = asyncHandler(async (req, res) => {

    const incomingRefreshToken = req.cookies?.refreshToken;

    const { accessToken, refreshToken } =
        await rotateRefreshToken(incomingRefreshToken);

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax"
    };

    return res.status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(200, {}, "Tokens refreshed successfully")
        );
});

export { registerUser, loginUser, getCurrentUser, logoutUser, refreshAccessToken };