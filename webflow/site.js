(function(){var d=document,B='https://cdn.jsdelivr.net/gh/SIMON123ROV/boring-site@0f3a71f2099a699db99725f30046d0ec522a5f00/';
function load(u,ok,bad){var s=d.createElement('script');s.src=B+u;if(ok)s.onload=ok;if(bad)s.onerror=bad;d.body.appendChild(s)}
load('webflow/boring-site.js');
if(d.getElementById('boring-stage'))load('dist/boring.js',function(){d.documentElement.classList.add('has-3d')},function(){d.documentElement.classList.add('no-3d')})})();
