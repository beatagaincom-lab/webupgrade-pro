(() => {
  'use strict';
  const menu = document.getElementById('siteNav');
  const toggle = document.getElementById('menuToggle');
  const closeMenu = () => { if (!menu || !toggle) return; menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false'); toggle.textContent='Menü'; };
  if (toggle && menu) {
    toggle.addEventListener('click', () => { const open=toggle.getAttribute('aria-expanded')!=='true'; menu.classList.toggle('is-open',open); toggle.setAttribute('aria-expanded',String(open)); toggle.textContent=open?'Schliessen':'Menü'; });
    menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('is-open')){closeMenu();toggle.focus();}});
    window.matchMedia('(min-width:821px)').addEventListener('change',e=>{if(e.matches)closeMenu();});
  }
  const year=document.getElementById('year'); if(year)year.textContent=String(new Date().getFullYear());
  document.querySelectorAll('[data-contact-intent]').forEach(link=>link.addEventListener('click',()=>{
    const field=document.querySelector('#contactForm [name="nachricht"]');
    if(field&&!field.value.trim())field.value=link.dataset.contactIntent;
  }));
})();
