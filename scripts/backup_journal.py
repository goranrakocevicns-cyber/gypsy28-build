#!/usr/bin/env python3
"""Mirror public journal posts and image assets to GitHub Pages."""
import json, pathlib, urllib.request, urllib.parse, hashlib, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/"content/posts/index.json"
IMAGES=ROOT/"content/images"
API="https://kfpdzqwtninhdkwtjruc.supabase.co/functions/v1/public-posts"
ALLOWED="kfpdzqwtninhdkwtjruc.supabase.co"
BASE="/gypsy28-build/"
def download(url):
    req=urllib.request.Request(url,headers={"User-Agent":"Gypsy28-GitHub-Backup/1.0"})
    with urllib.request.urlopen(req,timeout=35) as r:
        return r.read()
def mirror(url):
    if not url or not isinstance(url,str): return url
    if url.startswith(BASE+"content/images/"): return url
    parsed=urllib.parse.urlparse(url)
    if parsed.scheme!="https" or parsed.hostname!=ALLOWED or not parsed.path.startswith("/storage/v1/object/public/gypsy28-images/"):
        return url
    ext=pathlib.Path(parsed.path).suffix.lower()
    if ext not in (".jpg",".jpeg",".png",".webp",".gif",".avif"): ext=".bin"
    name=hashlib.sha256(url.encode()).hexdigest()[:24]+ext
    target=IMAGES/name
    if not target.exists():
        data=download(url)
        if not data or len(data)>20000000: raise ValueError("Invalid image: "+url)
        IMAGES.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    return BASE+"content/images/"+name
def main():
    try:
        live=json.loads(download(API+"?backup="+str(int(time.time()))))
        if not isinstance(live,list) or not live: raise ValueError("Empty or invalid live posts")
    except Exception as exc:
        if not OUT.exists(): raise
        print("Supabase unavailable, preserving existing GitHub backup:",exc)
        return
    existing={p.get("slug"):p for p in json.loads(OUT.read_text())} if OUT.exists() else {}
    result=[]
    for post in live:
        if not isinstance(post,dict) or not post.get("slug"): continue
        old=existing.get(post["slug"],{})
        post=dict(post)
        for key in ("image",):
            try: post[key]=mirror(post.get(key))
            except Exception as exc:
                if old.get(key): post[key]=old[key]
                else: raise RuntimeError("Cannot mirror cover for "+post["slug"]) from exc
        gallery=[]
        old_gallery=old.get("gallery") or []
        for i,url in enumerate(post.get("gallery") or []):
            try: gallery.append(mirror(url))
            except Exception as exc:
                if i<len(old_gallery) and old_gallery[i].startswith(BASE+"content/images/"): gallery.append(old_gallery[i])
                else: raise RuntimeError("Cannot mirror photo for "+post["slug"]) from exc
        post["gallery"]=gallery
        result.append(post)
    if len(result)<len(existing):
        raise RuntimeError("Live API returned fewer posts than backup; refusing destructive overwrite")
    result.sort(key=lambda p:str(p.get("published_at") or p.get("date") or ""),reverse=True)
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    print("Mirrored",len(result),"posts and",sum(len(p.get("gallery") or []) for p in result),"gallery photos")
if __name__=="__main__": main()
