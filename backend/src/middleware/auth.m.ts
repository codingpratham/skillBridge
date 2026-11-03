import type { NextFunction , Request , Response} from "express"
import jsonwebtoken from "jsonwebtoken"


declare module "express"{
    interface Request{
        userId:String
    }
}

export const authMiddleware = async(req : Request , res : Response , next : NextFunction) =>{
    try {
        const token = req.cookies.refreshToken

        if(!token){
            return res.status(411).json({
                message:"token invalid"
            })
        }

        const tokenVerification = await jsonwebtoken.verify(token , process.env.REFRESH_TOKEN_SECRET as string) as {id:string , type:string}

        if(tokenVerification.type !== "refresh"){
            return res.status(401).json({
                message:"token invalid"
            })
        } 

        const decodedToken = await jsonwebtoken.decode(token) as {id:string , type:string}

        req.userId = decodedToken.id

        next()
        
    } catch (error:any) {
        console.error("Error in authMiddleware:", error)
        return res.status(500).json({
            message:"auth middleware error"
        })
    }
}