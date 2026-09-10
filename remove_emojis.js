const fs = require('fs');

const files = fs.readdirSync('public').filter(f => f.endsWith('.js') || f.endsWith('.html'));

for (const f of files) {
  const filePath = 'public/' + f;
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;
  
  // Custom text replacements using unicode escapes
  // Trash bin is \uD83D\uDDD1
  // Heart is \u2764\uFE0F
  content = content.replace(/\uD83D\uDDD1 Remove Store/g, "Remove Store");
  content = content.replace(/\u2764\uFE0F My Wishlist/g, "My Wishlist");
  
  // Replace symbols explicitly
  // Heart, Warning(\u26A0\uFE0F), Pin(\uD83D\uDCCD), Trash, Cross(\u274C), Check(\u2705), Phone(\uD83D\uDCF1), x(\u2715), warning text (\u26A0)
  const emojis = ['\u2764\uFE0F', '\u26A0\uFE0F', '\u26A0', '\uD83D\uDCCD', '\uD83D\uDDD1', '\u274C', '\u2705', '\uD83D\uDCF1', '\u2715'];
  
  for (const emoji of emojis) {
      content = content.split(emoji).join('');
  }
  
  // Clean up any double spaces left behind from removed emojis
  content = content.replace(/  +/g, ' ');
  
  if(content !== original) {
    fs.writeFileSync(filePath, content);
    console.log(`Removed emojis from ${f}`);
  }
}
console.log('Done!');
