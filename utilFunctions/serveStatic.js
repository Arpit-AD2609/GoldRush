import path from 'node:path'
import fs from 'node:fs/promises'
import {getContentType} from './getContentType.js'
import {sendResponse} from './sendResponse.js'

export async function serveStatic(req,res,baseDir){
    const publicDir= path.join(baseDir, 'public')

    // Parse the URL so "?query" parts are dropped and "/../" segments are resolved
    const { pathname } = new URL(req.url, 'http://localhost')

    // Turn encoded characters like "%20" back into normal text
    let decodedPath
    try {
        decodedPath = decodeURIComponent(pathname)
    } catch {
        // A broken encoding like "%E0%A4" cannot be decoded, so the request is invalid
        return sendResponse(res, 400, 'text/plain; charset=utf-8', 'Bad request')
    }

    const filepath = path.join(
    publicDir,
    decodedPath === '/' ? 'index.html' : decodedPath
)

    // Security check: the final path must stay inside the public folder,
    // so files like data/transactions.txt or server.js can never be read
    if (!filepath.startsWith(publicDir + path.sep)) {
        return sendResponse(res, 403, 'text/plain; charset=utf-8', 'Forbidden')
    }

    try{

        const extensionType= path.extname(filepath)
        const contentType= getContentType(extensionType)

        const fileContent= await fs.readFile(filepath)

        sendResponse(res, 200, contentType, fileContent)


    }
    catch(err){
        // A missing file (ENOENT) or a folder (EISDIR) is a normal 404; only log surprises
        if (err.code !== 'ENOENT' && err.code !== 'EISDIR') console.error(err)
        sendResponse(res, 404, 'text/plain; charset=utf-8', 'File not found')
    }
}
