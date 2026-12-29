// Escreve um ficheiro .xlsx simples (cabeçalho a cores, primeira linha fixa, filtros e formatos de número).
// folhas: [{ nome, colunas: [{ t: título, larg, f: formato }], linhas: [[valores]] | { grupo: texto }, filtro }]
// O JSZip vem no mesmo ficheiro do PptxGenJS, carregado só quando alguém exporta.
import { biblioteca } from './export.js?v=20261229-090044';

const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letra = i => (i >= 26 ? letra(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
// Estilos (posição em cellXfs): formatos dos números, cabeçalho e título de grupo
const EST = { texto: 0, int: 1, dec1: 2, sinal1: 3, cab: 4, grupo: 5, negrito: 6 };

function celula(v, col, lin, est) {
  const ref = `${letra(col)}${lin}`;
  if (v == null || v === '') return `<c r="${ref}" s="${est}"/>`;
  return typeof v === 'number' ? `<c r="${ref}" s="${est}"><v>${v}</v></c>` : `<c r="${ref}" s="${est}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
}

function folhaXml(f) {
  const n = f.colunas.length, fim = letra(n - 1), temCab = f.colunas.some(c => c.t);
  const linhas = [];
  if (temCab) linhas.push(`<row r="1" ht="22" customHeight="1">${f.colunas.map((c, i) => celula(c.t, i, 1, EST.cab)).join('')}</row>`);
  for (const l of f.linhas) {
    const r = linhas.length + 1;
    linhas.push(l.grupo ? `<row r="${r}">${f.colunas.map((c, i) => celula(i ? null : l.grupo, i, r, EST.grupo)).join('')}</row>`
      : `<row r="${r}">${l.map((v, i) => celula(v, i, r, EST[f.colunas[i].f] || 0)).join('')}</row>`);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0">${temCab ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${f.colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.larg || 14}" customWidth="1"/>`).join('')}</cols><sheetData>${linhas.join('')}</sheetData>${f.filtro ? `<autoFilter ref="A1:${fim}${linhas.length}"/>` : ''}</worksheet>`;
}

const fonte = (cor, b) => `<font>${b ? '<b/>' : ''}<sz val="11"/><color rgb="FF${cor}"/><name val="Calibri"/></font>`;
const fundo = cor => `<fill><patternFill patternType="solid"><fgColor rgb="FF${cor}"/></patternFill></fill>`;
const xf = (num, fo, fi, al = '') => `<xf numFmtId="${num}" fontId="${fo}" fillId="${fi}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${al ? ' applyAlignment="1"' : ''}>${al}</xf>`;
const estilos = cor => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0"/><numFmt numFmtId="165" formatCode="+0.0;-0.0;0.0"/></numFmts><fonts count="3">${fonte('1A1A1A')}${fonte('FFFFFF', true)}${fonte('1A1A1A', true)}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fundo(cor)}${fundo('EEF1F5')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7">${xf(0, 0, 0)}${xf(3, 0, 0)}${xf(164, 0, 0)}${xf(165, 0, 0)}${xf(0, 1, 2, '<alignment vertical="center"/>')}${xf(0, 2, 3)}${xf(0, 2, 0)}</cellXfs></styleSheet>`;

export async function descarregarExcel(nome, folhas, cor = '#10152A') {
  await biblioteca();
  const z = new window.JSZip(), NS = 'http://schemas.openxmlformats.org';
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  z.file('[Content_Types].xml', `${cab}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${folhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', `${cab}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  // O Excel guarda o filtro de cada folha também como nome escondido
  const nomes = folhas.map((f, i) => (f.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(f.nome)}'!$A$1:$${letra(f.colunas.length - 1)}$${f.linhas.length + 1}</definedName>` : '')).join('');
  z.file('xl/workbook.xml', `${cab}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${folhas.map((f, i) => `<sheet name="${x(f.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${nomes ? `<definedNames>${nomes}</definedNames>` : ''}</workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `${cab}<Relationships xmlns="${NS}/package/2006/relationships">${folhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${folhas.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', estilos(cor.replace('#', '').toUpperCase()));
  folhas.forEach((f, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, folhaXml(f)));
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Stater - ${nome}.xlsx`.replace(/[\\/:*?"<>|]/g, '');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
