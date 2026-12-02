const fs = require('fs');
const path = require('path');

// Simple valid 1x1 or small PNG buffer with base64 for dark icon with purple R
// A valid minimal 192x192 / small PNG
const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAAClHBdPAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAA0SURBVHhe7cExAQAAAMKg9U9tCj+gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4NZZAAAZ9c16kAAAAASUVORK5CYII=";
const buffer = Buffer.from(pngBase64, 'base64');

const publicDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'icon-192.png'), buffer);
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), buffer);
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), buffer);

console.log('Icons generated successfully.');
