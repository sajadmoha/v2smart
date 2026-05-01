const fs = require('fs');
const path = require('path');

const dirsToSearch = ['/Users/gh/Desktop/sahara1/sahara_dashboard/src/components', '/Users/gh/Desktop/sahara1/sahara_dashboard/src/pages'];

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.jsx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      
      // Fix Layout issues where the developer forced reverse
      content = content.replace(/\$\{language === 'ar' \? 'flex-row' : 'flex-row-reverse'\}/g, 'flex-row');
      content = content.replace(/\$\{language === 'ar' \? 'flex-row-reverse' : 'flex-row'\}/g, 'flex-row-reverse');
      
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content);
        console.log('Updated', fullPath);
      }
    }
  }
}

dirsToSearch.forEach(processDir);
console.log('Done');
