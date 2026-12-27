// Original loop charts. Each hook is four three-note cells in scale degrees.
// 8 and 9 are the tonic and second above the octave. Bass and answer parts
// follow the same key, with the final bar leading back to the pickup.
const styles = [
  // Guitar octaves, pedal bass and a galloping kick.
  ['sawtooth',  .105, 'sawtooth',  .205, 'x..x.x..x.x..x..','x.x...x.x.xx..x.', '10120102', [0,3,5],  .29, .00],
  // Pulse lead with a quick triangle echo and short note gates.
  ['square',    .093, 'triangle',  .365, 'x...x..xx...x.x.','..x.x.x...x.x.xx', '10302010', [0,2,3],  .16, .04],
  // Wide synths, octave pump and sustained lines.
  ['sawtooth',  .094, 'sawtooth',  .212, 'x...x...x...x...','..x...x...x...xx', '10300120', [0,3,6],  .42, .00],
  // Offbeat brass, syncopated bass and swung kit.
  ['triangle',  .175, 'triangle',  .385, 'x.....x.x..x..x.','x.x.xx..x.x...x.', '10020302', [0,2,5],  .23, .21],
];
const charts = {
  space: [60, true, 118, 2, "358975638532", "1565", true],
  manor: [62, true, 106, 3, "533515862352", "1565", true],
  room: [59, false, 138, 1, "135882356432", "1467", true],
  rage: [64, false, 178, 0, "111538372125", "1635", false],
  landing: [62, false, 164, 0, "151513865232", "1645", true],
};

export function buildCues(mf) {
  const result = {};
  for (const [name, [key, major, bpm, style, hook, changes, long]] of Object.entries(charts)) {
    const [lw,lv,bw,bv,k,h,pattern,pulse,ld,sw] = styles[style];
    const scale = major ? [0,2,4,5,7,9,11] : [0,2,3,5,7,8,10];
    const note = n => key + scale[(n+6)%7] + 12*Math.floor((n-1)/7);
    const ch = [], bass = [], lead = Array(32).fill(null), answer = lead.slice();
    for (let cell=0; cell<4; cell++) {
      const root = +changes[cell];
      const chord = [0,2,4,6].map(d=>note(root+d)-12);
      if (chord[0]>55) for(let j=0;j<4;j++) chord[j]-=12;
      ch.push(chord);
      const low = 31 + (note(root)-31)%12;
      for(const n of pattern) bass.push(n==='0'?null:mf(low+[0,0,7,12][n]));
      const start = cell*8;
      // Repeat the pickup with a changed ending, then answer above the chord.
      for(let i=0;i<3;i++){
        const degree = +hook[cell*3+i];
        const pickup = cell%2 ? [[0,2,4],[1,3,6],[0,4,6],[0,3,6]][style] : pulse;
        const tick = start+pickup[i];
        lead[tick] = mf(note(degree));
        const reply = cell===0 || (cell===2 && i===0) ? degree :
          cell===3 ? [5,2,1][i] : degree>6 ? degree-2 : degree+2;
        answer[tick] = mf(note(reply));
      }
      if(cell===1 || cell===3) answer[start+7]=mf(note(cell===1 ? +hook[6] : 2));
    }
    result[name] = {bpm, style, long, lead, answer, bass, ch, k, h, s:'....x.......x...',
      lw,lv,bw,bv,sw,ld, pad:style===2 ? .064 : .043, pw:style===3?'triangle':'sawtooth',
      arp:style===1 ? .061 : .039, aw:'triangle', as:style===1?1:2,
      ap:style===2?[0,1,2,3,2,1]:[0,2,1,3,1,2], clap:style===2 || style===3,
      perc:'...x......x..x..'};
  }
  return result;
}
