import {test, expect, area} from './helpers.js';

function examplePdf(){
 const stream='BT /F1 12 Tf 1 0 0 1 40 760 Tm (Model: AP-PDF-01) Tj 0 -20 Td (Center frequency: 5180 MHz) Tj 0 -20 Td (EIRP: 23 dBm) Tj ET';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream',
 ];
 let pdf='%PDF-1.4\n';
 const offsets=objects.map((object,index)=>{
  const offset=pdf.length;
  pdf+=(index+1)+' 0 obj\n'+object+'\nendobj\n';
  return offset;
 });
 const xref=pdf.length;
 pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('');
 return Buffer.from(pdf+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
}

test('ficha PDF funciona offline e só preenche após revisão', async ({page})=>{
 await area(page,'Wi-Fi').click();
 await page.getByText('Importar ficha técnica do AP',{exact:true}).click();
 await page.getByLabel('Arquivo da ficha técnica').setInputFiles({name:'ficha.pdf',mimeType:'application/pdf',buffer:examplePdf()});
 await page.getByRole('button',{name:'Ler ficha'}).click();
 const apply=page.getByRole('button',{name:'Aplicar valores selecionados'});
 await expect(apply).toBeEnabled();
 await expect(page.getByLabel('Identificação e modelo do AP')).toHaveValue('');
 await expect(page.getByLabel('EIRP em dBm')).toHaveValue('');
 await apply.click();
 await expect(page.getByLabel('Identificação e modelo do AP')).toHaveValue('AP-PDF-01');
 await expect(page.getByLabel('Frequência central em GHz')).toHaveValue('5.18');
 await expect(page.getByLabel('EIRP em dBm')).toHaveValue('23');
 await expect(page.getByLabel('Sinal mínimo em dBm')).toHaveValue('-67');
 await expect(page.getByLabel('Perda adicional estimada em dB')).toHaveValue('0');
});
