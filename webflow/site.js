(function(){var d=document,R=matchMedia('(prefers-reduced-motion:reduce)').matches,st=d.getElementById('boring-stage');
if(st){var s=d.createElement('script');s.src='https://cdn.jsdelivr.net/gh/SIMON123ROV/boring-site@main/dist/boring.js';s.onload=function(){d.documentElement.classList.add('has-3d')};s.onerror=function(){d.documentElement.classList.add('no-3d')};d.body.appendChild(s)}
var f=d.querySelector('.lb-frame'),S=f?[].slice.call(f.querySelectorAll('.shot')):[];
if(S.length>1){var i=0,t;var go=function(n){n=Math.max(0,Math.min(S.length-1,n));S.forEach(function(x,j){x.classList.toggle('is-on',j>0&&j<=n)});i=n;clearTimeout(t);if(!R&&i<S.length-1)t=setTimeout(function(){go(i+1)},7000)};
f.addEventListener('click',function(e){if(e.target.closest('a,input,textarea,button,form'))return;go(e.clientX<innerWidth*.25?i-1:i+1)});
var x0=null;f.addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});
f.addEventListener('touchend',function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)go(dx<0?i+1:i-1);x0=null});
d.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();go(i+1)}else if(e.key==='ArrowLeft')go(i-1)});go(0)}
if(!st)d.addEventListener('keydown',function(e){var a=d.activeElement;if(e.key==='Escape'&&!(a&&/INPUT|TEXTAREA/.test(a.tagName)))location.href='/'})})();
