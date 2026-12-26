/* Shared nav, footer and theme for the drawn pages. */
{
const page=document.body.dataset.page, spot=document.documentElement.dataset.ink||'red';
const I={
 day:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12 2a10 10 0 0 1 0 20z" fill="currentColor"/></svg>',
 cmd:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h6v5H9zM9 14h6v5H9z" fill="currentColor"/></svg>',
 l:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2 5 12l12 10z" fill="currentColor"/></svg>',
 r:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 2 12 10L7 22z" fill="currentColor"/></svg>',
 tape:'<svg viewBox="0 0 46 30" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M0 0h46v30H0zM5 5v15h36V5zm9 3.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm18 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM20 9h6v7h-6zM12 24h22v3H12z"/></svg>'};
window.ICON=I;
const L=[['home','Home','home'],['writings','Writings','writings'],['software','Software','software'],['artifacts','Artifacts','artifacts'],['cv','CV','cv']];
document.body.insertAdjacentHTML('afterbegin',`<nav class="nav" aria-label="Main"><b><a href="home.html">NCA.ink</a></b><ul>${L.map(([k,n,f])=>`<li${k=='home'?' class="home"':''}><a href="${f}.html"${page==k?' aria-current="page"':''}>${n}</a></li>`).join('')}</ul><button class="tape" type="button" aria-label="Open music player">${I.tape}</button><button type="button" id="theme" aria-label="Day or night">${I.day}</button><button type="button" aria-label="Commands">${I.cmd}</button></nav>`);
const Q=[['Ohne Musik wäre das Leben ein Irrtum.','Without music, life would be a mistake.',15],["L'existence précède l'essence.",'Existence precedes essence.',2],['No tree can grow to heaven unless its roots reach down to hell.','',24]];let q=0;
document.body.insertAdjacentHTML('beforeend',`<footer class="foot"><div class="wrap q"><button class="sq" type="button" data-q="-1" aria-label="Previous quote">${I.l}</button><p id="quote" aria-live="polite"></p><button class="sq" type="button" data-q="1" aria-label="Next quote">${I.r}</button></div><div class="wrap c"><p>NCA.ink, Europe, 2026</p><p id="qn"></p><p><a href="https://github.com/kygura">GitHub</a><a href="cv.html">Email</a><a href="cv.html">CV</a></p></div></footer>`);
const show=()=>{const [a,b,n]=Q[q];document.getElementById('quote').innerHTML=a+(b?`<span>${b}</span>`:'');document.getElementById('qn').textContent=String(n).padStart(2,'0')+'/41'};show();
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{q=(q+Number(b.dataset.q)+Q.length)%Q.length;show()});
const R=document.documentElement,set=t=>{if(t=='night')R.dataset.theme='night';else delete R.dataset.theme};
set(location.hash=='#night'?'night':'day');
document.getElementById('theme').onclick=()=>set(R.dataset.theme=='night'?'day':'night');
/* keep the theme when walking from page to page */
document.addEventListener('click',e=>{const a=e.target.closest('a[href$=".html"]');if(a&&R.dataset.theme=='night')a.hash='night'},true);
}
