import path from 'node:path'
import fs from 'node:fs/promises'
import {getContentType} from './getContentType.js'
import {sendResponse} from './sendResponse.js' 

export async function serveStatic(req,res,baseDir){
    const publicDir= path.join(baseDir, 'public')
    const filepath = path.join(
    publicDir,
    req.url === '/' ? 'index.html' : req.url
)
    try{
       
        const extensionType= path.extname(filepath)
        const contentType= getContentType(extensionType)

        const fileContent= await fs.readFile(filepath)
        
        sendResponse(res, 200, contentType, fileContent)

        
    }
    catch(err){
        console.error(err)
        sendResponse(res, 404, 'text/plain', 'File not found')
    }
}