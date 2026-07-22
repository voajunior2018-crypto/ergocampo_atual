/* ============================================================
   ErgoCampo · docx-lote.js — AEP completa como .docx VERDADEIRO
   ------------------------------------------------------------
   Por que existe: seções de orientação mista em HTML (.doc) não
   são honradas de forma confiável fora do próprio Word que as
   gerou. O formato .docx resolve por definição: cada seção do
   document.xml carrega o seu <w:sectPr> com <w:pgSz orient>.
   O conteúdo entra por <w:altChunk> (HTML incorporado, que o
   Word converte ao abrir) — a MESMA técnica das bibliotecas
   html-docx: o layout de página é do sectPr, não do HTML.
   Tudo offline: ZIP próprio (armazenado, com CRC32), sem
   dependências externas.
   ============================================================ */
(function(){
  'use strict';

  /* ---------- CRC32 ---------- */
  const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
  function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC_T[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
  const te=new TextEncoder();

  /* ---------- ZIP (método STORE — sem compressão, à prova de campo) ---------- */
  function zipStore(entries){ // entries: [{name, data(Uint8Array|string)}]
    const parts=[], central=[]; let off=0;
    entries.forEach(e=>{
      const data=(typeof e.data==='string')?te.encode(e.data):e.data;
      const name=te.encode(e.name);
      const crc=crc32(data);
      const lf=new Uint8Array(30+name.length);
      const dv=new DataView(lf.buffer);
      dv.setUint32(0,0x04034b50,true); dv.setUint16(4,20,true); dv.setUint16(6,0x0800,true); // UTF-8 flag
      dv.setUint16(8,0,true); dv.setUint16(10,0,true); dv.setUint16(12,0,true);
      dv.setUint32(14,crc,true); dv.setUint32(18,data.length,true); dv.setUint32(22,data.length,true);
      dv.setUint16(26,name.length,true); dv.setUint16(28,0,true);
      lf.set(name,30);
      parts.push(lf,data);
      const cd=new Uint8Array(46+name.length);
      const cv=new DataView(cd.buffer);
      cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true); cv.setUint16(8,0x0800,true);
      cv.setUint16(10,0,true); cv.setUint16(12,0,true); cv.setUint16(14,0,true);
      cv.setUint32(16,crc,true); cv.setUint32(20,data.length,true); cv.setUint32(24,data.length,true);
      cv.setUint16(28,name.length,true);
      cv.setUint32(42,off,true);
      cd.set(name,46);
      central.push(cd);
      off+=lf.length+data.length;
    });
    const cdLen=central.reduce((a,c)=>a+c.length,0);
    const end=new Uint8Array(22); const ev=new DataView(end.buffer);
    ev.setUint32(0,0x06054b50,true); ev.setUint16(8,entries.length,true); ev.setUint16(10,entries.length,true);
    ev.setUint32(12,cdLen,true); ev.setUint32(16,off,true);
    const total=off+cdLen+22, out=new Uint8Array(total); let p=0;
    parts.concat(central,[end]).forEach(u=>{out.set(u,p);p+=u.length;});
    return out;
  }

  /* ---------- MHT (envelope MIME do altChunk, padrão html-docx) ---------- */
  function mht(html){
    // charset utf-8 declarado no MIME e no <meta>; QP não é necessário com 8bit
    return 'MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="ECB"\r\n\r\n'
      +'--ECB\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: 8bit\r\n\r\n'
      +html+'\r\n\r\n--ECB--\r\n';
  }

  /* ---------- sectPr por orientação (A4) ---------- */
  function sectPr(landscape,last){
    const pg=landscape
      ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="284" w:footer="284" w:gutter="0"/>'
      : '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="907" w:bottom="1134" w:left="907" w:header="284" w:footer="284" w:gutter="0"/>';
    const inner='<w:sectPr>'+pg+'</w:sectPr>';
    // seções intermediárias vivem num parágrafo; a última fica no fim do body
    return last?inner:'<w:p><w:pPr>'+inner+'</w:pPr></w:p>';
  }

  /* ---------- montador ---------- */
  // chunks: [{html, landscape:bool}] na ordem do documento
  window.EC_makeAepDocx=function(chunks){
    const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    let body='';
    const rels=[], overrides=[];
    let nc=0;
    chunks.forEach((c,i)=>{
      if(c.toc){
        // SUMÁRIO nativo: título + campo TOC (o Word preenche com os títulos
        // importados dos chunks — atualizar com botão direito → Atualizar campo)
        body+='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>SUMÁRIO</w:t></w:r></w:p>'
          +'<w:p><w:fldSimple w:instr=" TOC \\o &quot;1-3&quot; \\h \\z \\u "><w:r><w:t>Clique com o botão direito neste texto e escolha "Atualizar campo" para gerar o sumário.</w:t></w:r></w:fldSimple></w:p>'
          +'<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        return;
      }
      nc++;
      const rid='rIdChunk'+nc, nome='word/chunk'+nc+'.mht';
      const last=chunks.slice(i+1).every(x=>x.toc); // último chunk de conteúdo
      body+='<w:altChunk r:id="'+rid+'"/>'+sectPr(!!c.landscape, last);
      rels.push('<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk" Target="chunk'+nc+'.mht"/>');
      overrides.push('<Override PartName="/'+nome+'" ContentType="message/rfc822"/>');
    });
    const documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      +'<w:document '+NS+'><w:body>'+body+'</w:body></w:document>';
    const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      +'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      +'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      +'<Default Extension="xml" ContentType="application/xml"/>'
      +overrides.join('')
      +'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      +'</Types>';
    const relsRoot='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    const relsDoc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.join('')+'</Relationships>';
    const entries=[
      {name:'[Content_Types].xml',data:contentTypes},
      {name:'_rels/.rels',data:relsRoot},
      {name:'word/document.xml',data:documentXml},
      {name:'word/_rels/document.xml.rels',data:relsDoc}
    ];
    let ne=0;
    chunks.forEach(c=>{ if(c.toc) return; ne++; entries.push({name:'word/chunk'+ne+'.mht',data:mht(c.html)}); });
    return new Blob([zipStore(entries)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  };
})();
