const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const fromRoot = (...parts) => path.join(__dirname, ...parts);
const original = zlib.gunzipSync(fs.readFileSync(fromRoot('assets', 'app.js.gz'))).toString('utf8');
const core = fs.readFileSync(fromRoot('formatter-core.js'), 'utf8');
const legacyParserStart = original.indexOf('async function M(e)');
const uiStart = original.indexOf('function ee()', legacyParserStart);
if (legacyParserStart < 0 || uiStart < 0) throw new Error('Could not locate the original formatter functions.');

// Reuse the existing interface and ExcelJS bundle with the updated formatter functions.
let code = original.slice(0, legacyParserStart) + core + original.slice(uiStart);
const replace=(from,to)=>{if(!code.includes(from))throw new Error('Missing source fragment: '+from);code=code.replace(from,to);};
replace('Turn a Stay Staff Import export into a polished, client-ready rooming list in seconds.','Turn a Stay Planner Export or Staff Import into a client-ready rooming list with confirmation numbers.');
replace('Use the Excel file downloaded from the Stay ', 'Upload a Stay ');
replace('children:`Staff Import`','children:`Planner Export or Staff Import`');
replace(' rooming-list report.',' Excel rooming list.');
replace('Guest name`','Guest name and confirmation numbers`');
replace('Guest count and nightly rate`','Guest count and clearly labeled room charges`');
replace('Internal routing, order IDs, system room codes and unused fields are removed.','Confirmation codes and familiar room labels stay. Internal routing and unused fields are removed.');
replace('Recommended. Possible duplicates will be flagged for client confirmation.','Recommended. Matching guest names stay separate when confirmation codes differ.');
replace('(0,w.jsx)(`th`,{children:`Guest Name`}),','(0,w.jsx)(`th`,{children:`Guest Name`}),(0,w.jsx)(`th`,{children:`Stay Confirmation`}),');
replace('(0,w.jsx)(`td`,{children:e.name}),','(0,w.jsx)(`td`,{children:e.name}),(0,w.jsx)(`td`,{children:e.confirmation||`\u2014`}),');
replace('(0,w.jsx)(`th`,{children:`Rate`})','(0,w.jsx)(`th`,{children:t.rateLabel})');
replace('e.rate?`$${e.rate.toFixed(2)}`:`\u2014`','e.rate!=null?`$${e.rate.toFixed(2)}`:`\u2014`');
replace('Confirm possible duplicate','Confirm separate rooms');
replace('i.click(),URL.revokeObjectURL(n)','document.body.appendChild(i),i.click(),i.remove(),setTimeout(()=>URL.revokeObjectURL(n),60000)');
replace('if(!/\\.xlsx?$/i.test(e.name))','if(!/\\.xlsx$/i.test(e.name))');
replace('Please upload an Excel .xlsx or .xls file exported from Stay.','Please upload an Excel .xlsx file exported from Stay.');
replace('or drag and drop it here \u00b7 .xlsx or .xls','or drag and drop it here \u00b7 .xlsx');
replace('accept:`.xlsx,.xls`','accept:`.xlsx`');

const bundleName = 'index-planner-export-20261124.js';
const output = fromRoot('dist');
fs.mkdirSync(path.join(output, 'assets'), {recursive: true});
fs.copyFileSync(fromRoot('assets', 'index-DX4CMHCm.css'), path.join(output, 'assets', 'index-DX4CMHCm.css'));
fs.writeFileSync(path.join(output, 'assets', bundleName), code);
const html = fs.readFileSync(fromRoot('index.html'), 'utf8')
  .replace('index-roomtypes-20261023.js', bundleName)
  .replace('Format Stay Staff Import rooming lists', 'Format Stay Planner Export and Staff Import rooming lists');
fs.writeFileSync(path.join(output, 'index.html'), html);
console.log('Static formatter ready in dist/');
