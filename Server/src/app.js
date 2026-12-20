import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import { notFoundHandeler, errorHandeler } from "./middlewares/error.middleware.js"
import userRouter from "./routes/user.routes.js";
import helmet from "helmet"

const app = express()
app.use(helmet())

app.use(cors({
    origin:process.env.CORS_ORIGIN,
    credentials:true
}))

app.use(express.json())
app.use(cookieParser())
app.use(express.urlencoded({extended : true}))


app.get("/api/v1/health", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Server is healthy",
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.use("/api/v1/users",userRouter);

app.use(notFoundHandeler)
app.use(errorHandeler)


export {app};