/* ============================================================
   ÍCONES ErgoCampo — traço fino duotone (dourado + verde)
   Usados nos elementos pequenos e como fallback elegante
   quando a imagem hero (img/<id>.webp) não existir.
   ============================================================ */
(function(){
  const W=(b)=>'<svg viewBox="0 0 48 48" fill="none" stroke="#e8c85a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:100%;height:100%;display:block">'+b+'</svg>';
  window.EC_ICON={
    varredura:W('<rect x="12" y="8" width="24" height="34" rx="3"/><rect x="19" y="4" width="10" height="7" rx="2" fill="#12202e"/><path d="M17 22h8 M17 28h5" opacity=".55"/><path d="M25 33l3.5 3.5L35 29" stroke="#4fbf8b" stroke-width="2.2"/>'),
    iluminancia:W('<circle cx="24" cy="24" r="6.5"/><path d="M24 8v5 M24 35v5 M8 24h5 M35 24h5 M12.7 12.7l3.5 3.5 M31.8 31.8l3.5 3.5 M35.3 12.7l-3.5 3.5 M16.2 31.8l-3.5 3.5"/><circle cx="24" cy="24" r="2.2" fill="#4fbf8b" stroke="none"/>'),
    conforto:W('<path d="M17 10a3.5 3.5 0 0 1 7 0v17"/><path d="M17 10v17"/><circle cx="20.5" cy="32.5" r="5.5"/><circle cx="20.5" cy="32.5" r="2.4" fill="#4fbf8b" stroke="none"/><path d="M20.5 30v-16" stroke="#4fbf8b" stroke-width="2"/><path d="M31 16c3 2.5 3 6.5 0 9 M35 12c5 4.5 5 12 0 16.5" opacity=".8"/>'),
    niosh:W('<rect x="14" y="26" width="20" height="14" rx="2.5"/><path d="M14 31h20 M22 26v-3 M26 26v-3"/><path d="M24 20V7" stroke="#4fbf8b" stroke-width="2.2"/><path d="M18.5 12.5L24 7l5.5 5.5" stroke="#4fbf8b" stroke-width="2.2"/>'),
    kimlhc:W('<rect x="12" y="18" width="24" height="20" rx="2.5"/><path d="M12 26h24 M24 18v20"/><path d="M18 18v-4a6 6 0 0 1 12 0v4" stroke="#4fbf8b" stroke-width="2"/>'),
    kimpp:W('<rect x="11" y="17" width="15" height="13" rx="2"/><path d="M8 34h24"/><circle cx="14" cy="38.5" r="2.6"/><circle cx="27" cy="38.5" r="2.6"/><path d="M32 34l4-15"/><path d="M37 25h5 M40 22l3 3-3 3" stroke="#4fbf8b" stroke-width="2"/>'),
    strain:W('<circle cx="27" cy="25" r="6" stroke="#4fbf8b" stroke-width="2"/><path d="M13 18c0-3 4-3 4 0v6 M17 20c0-3 4-3 4 0v5 M21 21c0-3 4-3 4 0v4"/><path d="M13 24c-2 6 1 12 7 14 4 1.4 8 .4 11-2"/><path d="M36 15l3-3 M38 20h4 M33 12v-4" stroke="#4fbf8b" stroke-width="1.6" opacity=".9"/>'),
    reba:W('<circle cx="31" cy="11" r="3.6"/><path d="M29 16L19 26"/><path d="M19 26l-2 12 M19 26l8 4 3 8"/><path d="M24 21l7 3" opacity=".85"/><path d="M13 34a9 9 0 0 1 4-7" stroke="#4fbf8b" stroke-width="1.7" stroke-dasharray="2.5 3"/>'),
    rula:W('<path d="M10 32h13"/><path d="M23 32L32 15"/><circle cx="10" cy="32" r="2.6" fill="#e8c85a" stroke="none"/><circle cx="23" cy="32" r="2.6" fill="#4fbf8b" stroke="none"/><circle cx="32" cy="15" r="2.6" fill="#e8c85a" stroke="none"/><path d="M29 30a8 8 0 0 0-3-6" stroke="#4fbf8b" stroke-width="1.6" stroke-dasharray="2.5 3"/><path d="M32 12V8 M29.5 10.5L32 8l2.5 2.5" stroke="#4fbf8b" stroke-width="1.7"/>'),
    rosa:W('<rect x="10" y="8" width="24" height="16" rx="2.5"/><path d="M22 24v4 M16 28h12"/><path d="M12 36h22" opacity=".85"/><path d="M38 20v10 M38 30l-3 6 M38 30l3 6 M38 22h-2.5" stroke="#4fbf8b" stroke-width="1.7"/><circle cx="38" cy="17.5" r="2.4" stroke="#4fbf8b" stroke-width="1.7"/>'),
    corlett:W('<circle cx="21" cy="9.5" r="3.6"/><path d="M15 17c4-2.5 8-2.5 12 0l1.5 10h-3L27 40h-3.5l-1-9h-1l-1 9H17l1.5-13h-3z"/><circle cx="29.5" cy="27" r="2" fill="#4fbf8b" stroke="none"/><circle cx="29.5" cy="27" r="5" stroke="#4fbf8b" stroke-width="1.5" opacity=".85"/><circle cx="29.5" cy="27" r="8" stroke="#4fbf8b" stroke-width="1.1" opacity=".45"/>'),
    quadro:W('<path d="M9 12h14 M9 19h11 M9 26h8"/><circle cx="29" cy="24" r="7.5"/><path d="M34.5 29.5L40 35" stroke="#4fbf8b" stroke-width="2.2"/><path d="M26 24h6 M29 21v6" stroke="#4fbf8b" stroke-width="1.5" opacity=".9"/>'),
    consultor:W('<path d="M22 6l2.6 7.4L32 16l-7.4 2.6L22 26l-2.6-7.4L12 16l7.4-2.6z" stroke="#4fbf8b" stroke-width="1.9"/><path d="M34 26l1.6 4.4L40 32l-4.4 1.6L34 38l-1.6-4.4L28 32l4.4-1.6z"/><path d="M13 32l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" opacity=".8"/>'),
    ocra:W('<path d="M18 22c0-3 4-3 4 0v5 M22 23c0-3 4-3 4 0v4 M26 24c0-3 4-3 4 0v3"/><path d="M17 27c-1.5 5 1 10 6 11.5 3.5 1 7 .2 9.5-2"/><path d="M10 14a10 10 0 0 1 9-6" stroke="#4fbf8b" stroke-width="2" marker-end="none"/><path d="M19 5l2 3-3.5 1z" fill="#4fbf8b" stroke="none"/><path d="M38 34a10 10 0 0 1-9 6" stroke="#4fbf8b" stroke-width="2"/><path d="M29 43l-2-3 3.5-1z" fill="#4fbf8b" stroke="none"/>'),
    lifft:W('<path d="M9 40h30 M13 40V28 M21 40V22 M29 40V16"/><rect x="10" y="28" width="6" height="12" rx="1"/><rect x="18" y="22" width="6" height="18" rx="1"/><rect x="26" y="16" width="6" height="24" rx="1" stroke="#4fbf8b"/><path d="M11 12c6-5 16-5 24 0" stroke="#4fbf8b" stroke-width="1.6" stroke-dasharray="2 2.5"/><path d="M33 8l3 4-4.5 1z" fill="#4fbf8b" stroke="none"/>'),
    relatorio:W('<path d="M14 8h14l6 6v26H14z"/><path d="M28 8v6h6"/><path d="M19 34v-6 M24 34v-11 M29 34v-8" stroke="#4fbf8b" stroke-width="2.4"/>'),
    situacao:W('<path d="M24 6l14 5v10c0 9-6 15.5-14 18-8-2.5-14-9-14-18V11z"/><path d="M18 23l4.5 4.5L31 19" stroke="#4fbf8b" stroke-width="2.2"/>')
  };
  window.ecFillIcons=function(root){
    (root||document).querySelectorAll('[data-ico]').forEach(el=>{
      if(!el.dataset.done){ el.innerHTML=window.EC_ICON[el.dataset.ico]||''; el.dataset.done='1'; }
    });
  };
})();
