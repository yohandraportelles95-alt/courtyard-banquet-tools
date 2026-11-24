async function M(file) {
  const book = new C.default.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const normalize = value => O(value).replace(/\s+/g, ' ').trim().toUpperCase();
  let sheet, headerRow, columns;
  for (const candidate of book.worksheets) {
    candidate.eachRow((row, index) => {
      if (sheet) return;
      const labels = row.values.map(normalize);
      if (['FIRST NAME', 'LAST NAME', 'ARRIVE', 'DEPART'].every(label => labels.includes(label))) {
        sheet = candidate; headerRow = index; columns = new Map();
        row.eachCell((cell, column) => columns.set(normalize(cell.value), column));
      }
    });
    if (sheet) break;
  }
  if (!sheet) throw new Error('Please upload a Stay Staff Import or Planner Export with FIRST NAME, LAST NAME, ARRIVE and DEPART columns.');
  const get = (row, label) => columns.has(label) ? row.getCell(columns.get(label)).value : null;
  const hasNightlyRate = columns.has('OVERRIDE ROOM RATE');
  const rows = [], duplicates = new Map();
  for (let index = headerRow + 1; index <= sheet.rowCount; index++) {
    const row = sheet.getRow(index);
    const first = D(get(row, 'FIRST NAME')), last = D(get(row, 'LAST NAME'));
    if (!first && !last) continue;
    let arrival, departure;
    try { arrival = E(get(row, 'ARRIVE')); departure = E(get(row, 'DEPART')); }
    catch { throw new Error(`Please check the arrival and departure dates on row ${index}.`); }
    const nights = Math.round((departure - arrival) / 86400000);
    if (nights < 0) throw new Error(`Departure is before arrival on row ${index}.`);
    const code = O(get(row, 'ROOM TYPE')).toUpperCase();
    const rawRate = get(row, hasNightlyRate ? 'OVERRIDE ROOM RATE' : 'ROOM RATE');
    const rate = rawRate == null || O(rawRate) === '' ? null : k(rawRate);
    const confirmation = O(get(row, 'CONFIRMATION CODE'));
    const acrsConfirmation = O(get(row, 'THIRD-PARTY CONFIRMATION'));
    const key = [first, last, arrival.toISOString().slice(0,10), departure.toISOString().slice(0,10), code].join('|').toLowerCase();
    duplicates.set(key, (duplicates.get(key) || 0) + 1);
    rows.push({ first, last, name: `${first} ${last}`.trim(), arrival, departure, nights,
      roomType: stayRoomLabel(code), stayRoomCode: code,
      guests: Number(get(row, 'ADULTS') || 1) + Number(get(row, 'ADDITIONAL ADULTS') || 0),
      rate, confirmation, acrsConfirmation, duplicate: false, duplicateKey: key,
      reservationStatus: O(get(row, 'RESERVATION STATUS')) });
  }
  if (!rows.length) throw new Error('No reservations were found below the Stay headers.');
  rows.forEach(row => row.duplicate = duplicates.get(row.duplicateKey) > 1);
  const parseOptionalDate = value => { try { return value ? E(value) : undefined; } catch { return undefined; } };
  return { fileName: file.name, property: O(sheet.getCell('B1').value) || 'Courtyard Dallas Carrollton & Carrollton Conference Center',
    group: O(sheet.getCell('B2').value) || file.name.replace(/\.xlsx$/i, ''),
    groupArrival: parseOptionalDate(sheet.getCell('E2').value), groupDeparture: parseOptionalDate(sheet.getCell('H2').value),
    rateKind: hasNightlyRate ? 'nightly' : 'stay', rateLabel: hasNightlyRate ? 'Nightly Rate' : 'Room Charges (Stay)', rows };
}

async function N(data, contact, keepAll) {
  // A different confirmation always represents a separate booking.
  const seen = new Set();
  const rows = data.rows.filter(row => {
    if (keepAll) return true;
    const key = row.confirmation ? `stay:${row.confirmation}` : row.acrsConfirmation ? `acrs:${row.acrsConfirmation}` : row.duplicateKey;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  const book = new C.default.Workbook(); book.creator = 'Stay Rooming List Formatter';
  const sheet = book.addWorksheet('Current Rooming List', {views:[{state:'frozen', ySplit:7, showGridLines:false}]});
  sheet.columns = [{width:28},{width:21},{width:16},{width:16},{width:9},{width:51},{width:9},{width:21},{width:34}];
  sheet.properties.defaultRowHeight = 24;
  const fill = color => ({type:'pattern',pattern:'solid',fgColor:{argb:color}});
  const band = (range, value, color, size, ink) => {
    sheet.mergeCells(range); const cell = sheet.getCell(range.split(':')[0]); cell.value = value;
    cell.fill = fill(color); cell.font = {name:'Aptos', size, bold:true,color:{argb:ink}};
    cell.alignment = {vertical:'middle',horizontal:'left',wrapText:true};
  };
  band('A1:I1', `${data.group.toUpperCase()} — CURRENT ROOMING LIST`, T.charcoal, 18, T.white); sheet.getRow(1).height=36;
  band('A2:I2',data.property,T.cream,11,T.text); sheet.getRow(2).height=26;
  const start = data.groupArrival || new Date(Math.min(...rows.map(row=>+row.arrival)));
  const end = data.groupDeparture || new Date(Math.max(...rows.map(row=>+row.departure)));
  band('A3:I3',`${rows.length} reservations  |  Group dates: ${A(start)} – ${A(end)}`,T.white,11,T.text);
  band('A4:I4',`Prepared for: ${contact || 'Group Contact'}`,T.white,10,T.text);
  band('A5:I5','Please review the reservations below and enter corrections or special requests in Changes / Notes.',T.note,10,T.text); sheet.getRow(5).height=30;
  sheet.mergeCells('A6:I6'); sheet.getCell('A6').value = data.rateKind==='stay'
    ? 'Room Charges (Stay) is the total room amount from the Planner Export, not a nightly rate. Confirmation codes are retained as exported.'
    : 'Nightly rates are from the Staff Import. Confirmation codes are retained when included in the export.';
  sheet.getCell('A6').font={name:'Aptos',size:9,color:{argb:'FF60656B'}}; sheet.getCell('A6').alignment={wrapText:true,vertical:'middle'};sheet.getRow(6).height=28;
  sheet.getRow(7).values=['Guest Name','Stay Confirmation','Arrival','Departure','Nights','Room Type','Guests',data.rateLabel || 'Nightly Rate','Changes / Notes'];
  sheet.getRow(7).height=30;
  sheet.getRow(7).eachCell(cell=>{cell.fill=fill(T.charcoal);cell.font={name:'Aptos',size:10,bold:true,color:{argb:T.white}};cell.alignment={wrapText:true,vertical:'middle'};});
  rows.forEach((record,index)=>{
    const row=sheet.addRow([record.name,record.confirmation,record.arrival,record.departure,record.nights,record.roomType,record.guests,record.rate,record.duplicate?'Please confirm separate rooms':'']);
    row.height=record.roomType.length>62?42:record.roomType.length>40?32:26;
    row.eachCell({includeEmpty:true},(cell,column)=>{
      cell.font={name:'Aptos',size:10,color:{argb:T.text}};
      cell.alignment={vertical:'middle',horizontal:[3,4,5,7,8].includes(column)?'center':'left',wrapText:column===6||column===9};
      cell.border={bottom:{style:'thin',color:{argb:T.border}}};
      if(index%2===0)cell.fill=fill(T.light);
      if(column===9)cell.fill=fill(record.duplicate?T.warning:T.note);
    });
    row.getCell(2).numFmt='@';
    row.getCell(3).numFmt='mmm d, yyyy';row.getCell(4).numFmt='mmm d, yyyy';row.getCell(8).numFmt='$#,##0.00';
  });
  sheet.autoFilter={from:'A7',to:`I${7+rows.length}`};
  sheet.pageSetup={orientation:'landscape',paperSize:5,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:7',margins:{left:.25,right:.25,top:.4,bottom:.4,header:.2,footer:.2}};
  return new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
