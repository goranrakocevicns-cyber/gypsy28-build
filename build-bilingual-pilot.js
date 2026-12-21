'use strict';
const fs=require('node:fs');
const path=require('node:path');
const origin='https://goranrakocevicns-cyber.github.io';
const base='/gypsy28-build/';
const routes={"en":"en/journal/cnc-plywood-cutting/","sr":"sr/journal/secenje-sperploce/"};
const slug="2026-12-16-сечење-шперплоче-за-gypsy-28";
const esc=(value='')=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imageUrl=(src)=>new URL(String(src).replace(/^\/(?!gypsy28-build\/)/,''),origin+base).href;
function replace(input,needle,value){
  if(!input.includes(needle)) throw new Error('Pilot template marker missing: '+needle);
  return input.replace(needle,()=>value);
}
module.exports=(posts)=>{
  const post=posts.find(p=>p.slug===slug);
  const template=fs.readFileSync(path.join(__dirname,'post.html'),'utf8');
  if(!post?.title_en||!post?.body_en||!post?.body) throw new Error('Bilingual pilot source missing');
  const pictures=[...new Set([post.image,...(post.gallery||[])].filter(Boolean))];
  if(!pictures.length) throw new Error('Bilingual pilot images missing');
  const local=(lang)=>base+routes[lang],url=(lang)=>origin+local(lang);
  const json=JSON.stringify(post).replace(/</g,'\\u003c');
  for(const lang of ['en','sr']){
    const en=lang==='en',title=en?post.title_en:post.title,summary=en?post.summary_en:post.summary;
    const desc=esc(summary);
    const meta='<title>'+esc(title)+' | Gypsy 28 Build</title>'
      +'<meta name="description" content="'+desc+'"><link rel="canonical" href="'+url(lang)+'">'
      +['en','sr','x-default'].map(code=>'<link rel="alternate" hreflang="'+code+'" href="'+url(code==='sr'?'sr':'en')+'">').join('')
      +[['og:type','article'],['og:title',title],['og:description',summary],['og:url',url(lang)],['og:image',imageUrl(pictures[0])]].map(([k,v])=>'<meta property="'+k+'" content="'+esc(v)+'">').join('');
    const nav='<nav aria-label="'+(en?'Article language':'Језик чланка')+'" style="display:flex;gap:1em;margin-bottom:1em">'
      +['en','sr'].map(code=>'<a href="'+local(code)+'" hreflang="'+code+'" lang="'+code+'"'+(code===lang?' aria-current="page"':'')+'>'+code.toUpperCase()+'</a>').join('')+'</nav>';
    const initial='<h1>'+esc(title)+'</h1><div class="post-body">'+esc(en?post.body_en:post.body)+'</div><div class="gallery">'
      +pictures.map((src,i)=>'<div class="post-photo"><img src="'+esc(imageUrl(src))+'" '+(i?'loading="lazy" ':'')+'alt="'+esc(title)+'"></div>').join('')+'</div>';
    let html=replace(template,'<html lang="sr">','<html lang="'+lang+'">');
    html=replace(html,'<title>Gypsy 28 Build</title>',meta);
    if(en) html=replace(html,'← Назад на дневник','← Back to journal');
    html=replace(html,'<article id="post">Учитавање…</article>',nav+'<article id="post">'+initial+'</article><script type="application/json" id="pilot-post" data-slug="'+esc(slug)+'">'+json+'</script>');
    const directory=path.join(__dirname,routes[lang]);
    fs.mkdirSync(directory,{recursive:true});
    fs.writeFileSync(path.join(directory,'index.html'),html);
  }
};
