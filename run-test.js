const fs = require('fs');
const css = fs.readFileSync('src/index.css', 'utf8');
const appContext = fs.readFileSync('src/contexts/AppContext.jsx', 'utf8');
console.log("CSS length:", css.length);
console.log("CSS context:", css.substring(800, 1000));
console.log("AppContext starts with toggleTheme:", appContext.includes('toggleTheme'));
