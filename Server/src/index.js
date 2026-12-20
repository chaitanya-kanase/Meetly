import "dotenv/config"
import {createServer} from "node:http"

import connectDb from "./db/index.js"
import { app } from "./app.js"

connectDb()
.then(()=>{
    const server = createServer(app)
    
    server.listen(process.env.PORT,()=>{
        console.log(`Server Listing on port ${process.env.PORT}`)
    })
})
.catch((e)=>{
    console.error("Server startup failed:", error);
    process.exit(1);
})