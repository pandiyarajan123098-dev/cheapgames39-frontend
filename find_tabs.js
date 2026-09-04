const fs = require('fs');
const lines = fs.readFileSync('src/pages/Admin.js', 'utf8').split('\n');

console.log('=== ADMIN TABS IN ADMIN.JS ===');
lines.forEach((l, idx) => {
  if (l.includes('activeTab ===')) {
    console.log(`Line ${(idx + 1).toString().padStart(4, ' ')}: ${l.trim()}`);
  }
});
