const fs = require('fs');

const contextContent = fs.readFileSync('./src/contexts/AppContext.jsx', 'utf8');
const toggleFunc = contextContent.match(/const toggleTheme =.*?};/s);
console.log(toggleFunc ? toggleFunc[0] : 'Not found');
