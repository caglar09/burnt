#!/usr/bin/env python3
"""Fixture-only resources. No runtime downloads and no consuming-app modifications."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import urllib.request
import zlib

REV = "a8bc01c6dcb2933dca0f37180df6c516e226b346"
SOURCE = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/abeezee/"
FILES = {
    "ABeeZee-Regular.ttf": "2ecf01bdec7b6a8568825da840897f9b0aee8a86",
    "OFL.txt": "fc163c7f211e6aa6ad5d66171e2e7913d66190f0",
}

def git_blob(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()

def fetch(cache):
    cache.mkdir(parents=True, exist_ok=True)
    for name, expected in FILES.items():
        path = cache / name
        if path.exists():
            data = path.read_bytes()
        else:
            with urllib.request.urlopen(SOURCE + name, timeout=30) as response:
                data = response.read(1000000)
        if git_blob(data) != expected:
            raise RuntimeError(f"Pinned resource digest mismatch: {name}")
        path.write_bytes(data)
    return cache

def png():
    # Original generic check mark on navy disk; generated, not app artwork.
    n = 96
    def dist(x,y,ax,ay,bx,by):
        dx,dy=bx-ax,by-ay
        t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
        return ((x-ax-t*dx)**2+(y-ay-t*dy)**2)**.5
    rows=[]
    for y in range(n):
        row=bytearray([0])
        for x in range(n):
            if (x-47.5)**2+(y-47.5)**2>45**2:pixel=(0,0,0,0)
            elif min(dist(x,y,26,49,42,65),dist(x,y,42,65,71,33))<5:pixel=(255,255,255,255)
            else:pixel=(29,78,216,255)
            row.extend(pixel)
        rows.append(bytes(row))
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",n,n,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b"")

VECTOR = """<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="96" android:viewportHeight="96">
    <path android:fillColor="#1D4ED8" android:pathData="M48,3 A45,45 0,1 1,48,93 A45,45 0,1 1,48,3 Z"/>
    <path android:fillColor="#00000000" android:strokeColor="#FFFFFF" android:strokeWidth="10" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M26,49 L42,65 L71,33"/>
</vector>
"""
KEEP = """<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/burnt_lab_mark,@font/burnt_lab_font" />
"""

def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if isinstance(data,str):path.write_text(data,encoding="utf-8")
    else:path.write_bytes(data)

def android(app,cache):
    main=app/"android/app/src/main"
    if not (main/"AndroidManifest.xml").is_file():
        raise RuntimeError("Generate the fixture Android project first.")
    write(main/"res/drawable/burnt_lab_mark.xml",VECTOR)
    write(main/"res/font/burnt_lab_font.ttf",(cache/"ABeeZee-Regular.ttf").read_bytes())
    write(main/"res/raw/burnt_lab_keep.xml",KEEP)
    write(main/"assets/burnt-theme-lab/OFL.txt",(cache/"OFL.txt").read_bytes())

def ios(app,cache):
    root=app/"ios"
    projects=[p for p in root.glob("*.xcodeproj") if p.is_dir()]
    if len(projects)!=1:
        raise RuntimeError("Expected one generated iOS application project.")
    resource=root/"BurntThemeLabResources"
    write(resource/"ABeeZee-Regular.ttf",(cache/"ABeeZee-Regular.ttf").read_bytes())
    write(resource/"OFL.txt",(cache/"OFL.txt").read_bytes())
    # Use the existing target asset catalog and Xcode resource build phase.
    catalogs=[p for p in root.glob("*/*.xcassets") if p.is_dir() and p.parent.name!="Pods"]
    if len(catalogs)!=1:
        raise RuntimeError("Expected one app asset catalog; install manually if project layout differs.")
    image=catalogs[0]/"burnt_lab_mark.imageset"
    write(image/"burnt_lab_mark.png",png())
    write(image/"Contents.json",json.dumps({"images":[{"filename":"burnt_lab_mark.png","idiom":"universal"}],"info":{"author":"xcode","version":1}},indent=2))
    subprocess.run(["ruby",str(Path(__file__).with_name("link_ios.rb")),str(projects[0])],check=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--app-dir",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--platform",choices=["android","ios","fetch-only"],required=True)
    parser.add_argument("--cache-dir",type=Path)
    args=parser.parse_args()
    app=args.app_dir.resolve()
    # Restrict installer to the existing example application.
    if app != Path(__file__).resolve().parents[1] or app.name != "example":
        raise RuntimeError("Installer is restricted to the Burnt example.")
    cache=fetch(args.cache_dir or (app/".lab-resource-cache"))
    if args.platform=="android":android(app,cache)
    elif args.platform=="ios":ios(app,cache)
    else:
        write(cache/"burnt_lab_mark.png",png())
        write(cache/"burnt_lab_mark.xml",VECTOR)
        write(cache/"burnt_lab_keep.xml",KEEP)
    print(f"Theme Lab resource preparation succeeded: {args.platform}")
if __name__=="__main__":main()
