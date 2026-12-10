const centralFrequency = /(?:center|centre|central)\s+frequenc(?:y|ies)|frequ[eê]ncia\s+central/i;
const eirpLabel = /\b(?:e\.?i\.?r\.?p\.?|p\.?i\.?r\.?e\.?)\b/i;

export function extractApDatasheet(text) {
 const result = {name: [], frequency: [], eirp: []};
 const seen = new Set();
 function add(field, value, source) {
  const key=JSON.stringify([field,value,source]);
  if(!seen.has(key)){
   seen.add(key);
   result[field].push({value,source});
  }
 }
 for(const raw of text.normalize('NFKC').split(/\r?\n/)){
  const line=raw.trim().replace(/\s+/g,' ');
  const model=line.match(/^(?:model(?:\s+no\.?)?|modelo)\s*[:：]\s*([\w][\w .()/_-]{1,119})$/i);
  if(model)add('name',model[1],line);
  if(centralFrequency.test(line)){
   const values=[...line.matchAll(/(?<![\d.,-])(\d+(?:[.,]\d+)?)\s*(GHz|MHz)\b/gi)];
   if(values.length===1 && !/[<>≤≥]|\d\s*(?:-|–|—|to|a)\s*\d/i.test(line)){
    const [,number,unit]=values[0];
    const value=Number(number.replace(',','.'))/(unit.toLowerCase()==='mhz'?1000:1);
    if(value>=2.4&&value<=7.125)add('frequency',value,line);
   }
  }
  if(eirpLabel.test(line) && !/[<>≤≥]|\d\s*(?:-|–|—|to|a)\s*\d/i.test(line)){
   // A dBm value elsewhere on a mixed line may be conducted transmit power or sensitivity.
   if(/sensitiv|sensibil|\btx\b|conducted|conduzida|consumption/i.test(line))continue;
   const values=[...line.matchAll(/(?<![\d.,])([-−+]?\d+(?:[.,]\d+)?)\s*dBm\b/gi)];
   if(values.length===1){
    const value=Number(values[0][1].replace('−','-').replace(',','.'));
    if(value>=-30&&value<=60)add('eirp',value,line);
   }
  }
 }
 return result;
}
