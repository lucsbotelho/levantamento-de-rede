import {getDocument, PDFWorker} from 'pdfjs-dist';
import pdfWorkerSource from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';

export async function readDatasheetFile(file) {
 if(file.size>15*1024*1024)throw new Error('Selecione um arquivo de até 15 MB.');
 if(/\.txt$/i.test(file.name))return file.text();
 if(!/\.pdf$/i.test(file.name))throw new Error('Selecione um PDF ou TXT.');
 const data=new Uint8Array(await file.arrayBuffer());
 const url=URL.createObjectURL(new Blob([pdfWorkerSource],{type:'text/javascript'}));
 let port,worker,task;
 try{
  port=new Worker(url,{type:'module'});
  worker=new PDFWorker({port});
  task=getDocument({data,worker,isEvalSupported:false,useSystemFonts:false});
  const pdf=await task.promise;
  if(pdf.numPages>60)throw new Error('Use uma ficha com até 60 páginas ou cole apenas o trecho de rádio.');
  const pages=[];
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i);
   const content=await page.getTextContent();
   pages.push(content.items.filter(item=>'str' in item).map(item=>item.str+(item.hasEOL?'\n':' ')).join(''));
   page.cleanup();
  }
  return pages.join('\n');
 }finally{
  try{await task?.destroy();}finally{
   worker?.destroy();
   port?.terminate();
   URL.revokeObjectURL(url);
  }
 }
}
