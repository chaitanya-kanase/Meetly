import { ApiError } from "../utils/ApiError.js"

const notFoundHandeler = (req,res,next)=>{
    next(new ApiError(404,"Route not Found"));
}

const errorHandeler = (error,req,res,next)=>{
    if(res.hadersSent){
        return next(error)
    }

    const statusCode = error.statusCode || 500;

    const message = statusCode>=500 ? "Internal Server Error" : error.message;

    if(statusCode>= 500){
        console.error(error);
    }

    return res.status(statusCode).json({
        success : false,
        statusCode,
        message: message
    })
}

export { notFoundHandeler, errorHandeler }