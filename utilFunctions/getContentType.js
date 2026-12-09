export function getContentType(ext) {

  const types = {
    // Text files declare UTF-8 so symbols like "£" display correctly
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml"
  }

  // Unknown file types are sent as plain bytes instead of being treated as a web page
  return types[ext.toLowerCase()] || "application/octet-stream"
}
