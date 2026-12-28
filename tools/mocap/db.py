# Builds src/moves.js: a database of captured movement for motion matching. CMU data, free for any use (mocap.cs.cmu.edu).
import sys; sys.path.insert(0,'/home/claude/mocap'); from bake import *; from scipy.ndimage import gaussian_filter1d, median_filter; import base64
gl=globals()['glob']; HALF={'141','143','77'}; FPS=30
# file: (tag, from, to) in seconds, None = whole. tags: 0 anywhere, 1 defending stance, 2 idle, 3 kick
L=[('walk',0,'35_01 02_01 16_11 16_13 16_17 16_18 16_19 16_20 16_21 16_22 16_27 16_29 16_33 69_01 69_20 69_26'),
 ('run',0,'127_03 127_04 127_05 127_06 127_07 127_08 127_09 127_10 127_11 127_12 127_13 127_14 127_15 127_16 127_17 127_18 127_19 127_20 128_02 128_03 128_05 128_06 102_10 16_08 16_35 16_36 16_37 16_38 16_39 16_40 16_41 16_42 16_43 16_44 16_45 16_46 16_48 16_49 16_50 16_51 16_52 16_53 16_54 16_55 16_56 16_57 09_01 09_02 09_05 35_17 35_20 35_22 38_03 141_03 143_02'),
 ('def',1,'102_22 102_23 102_24 102_25 102_26 102_27 102_28'),('side',0,'141_33 143_40'),('back',0,'141_31 143_39')]
C=[(f,t,k,None,None) for k,t,s in L for f in s.split()]
C+=[('133_11',0,'walk',0,8.8),('133_12',0,'walk',0,8.1),('69_34',0,'back',2,20),('69_50',0,'back',None,None),('40_02',0,'turn',4,22),('69_34',0,'back',20,26)]
C+=[('10_02',3,'kick',None,None),('10_03',3,'kick',None,None),('10_05',3,'kick',None,None),('10_06',3,'kick',None,None),('11_01',3,'kick',None,None),('10_01',3,'kick',None,None)]
CY=[('35_01','walk'),('35_17','jog'),('16_45','run'),('127_08','run'),('102_10','run')]
def odd(v,s):   # gaussian with ends continued along their direction
    p=int(s*3)+1; a=2*v[0]-v[1:p+1][::-1] if len(v)>p else np.repeat(v[:1],p,0); b=2*v[-1]-v[-p-1:-1][::-1] if len(v)>p else np.repeat(v[-1:],p,0); return gaussian_filter1d(np.concatenate([a,v,b]),s,axis=0)[len(a):len(a)+len(v)]
def smooth(G,ft):   # takes the sensor noise out of the joints
    A=gaussian_filter1d(G,.016/ft,axis=1); u,_,v=np.linalg.svd(A); return u@v
def one(f,tag,kind,t0,t1):
    G,P,y,ft,st=gl(f)
    if f.split('_')[0] in HALF: ft*=2
    k=.93/st; H=P['Hips'][:,[0,2]]*k; h=heading(G); c=G[2][:,:,0]; ch=np.arctan2(c[:,2],c[:,0]); h2=h+.5*np.arctan2(np.sin(ch-h),np.cos(ch-h)); s=.24/ft
    if tag==2: s=1.2/ft
    root=odd(H,s if tag!=3 else .16/ft); hd=odd(h2,s); a0,a1=int((t0 or 0)/ft)+2,min(int((t1 or 1e9)/ft),len(h)-3)
    # feet on the ground: slow and low
    con=[]
    for side in('Right','Left'):
        A=P[side+'Foot']*k; sp=np.linalg.norm(np.gradient(gaussian_filter1d(A,.012/ft,axis=0),axis=0),axis=1)/ft
        T=P['RightToeBase']*k if side=='Right' else None
        lo=np.percentile(A[:,1],4); m=((sp<(.75 if kind!='run' else 1.1))&(A[:,1]<lo+.09)); con.append(median_filter(m.astype(int),max(3,int(.05/ft)|1)))
    G=smooth(G,ft); Gy=yawed(G,hd)
    if tag==1:   # basketball players crouch deeper than footballers: raise the chest by half
        u=Gy[2][:,:,1]; t=.55*gaussian_filter1d(np.arctan2(u[:,0],u[:,1]),.15/ft); c,s_=np.cos(t),np.sin(t); z=np.zeros_like(c); o=np.ones_like(c); Z=np.moveaxis(np.array([[c,-s_,z],[s_,c,z],[z,z,o]]),2,0)
        for b in(1,2,3,4,11,12,13,14): Gy[b]=np.einsum('nij,njk->nik',Z,Gy[b])
    idx=np.arange(a0,a1,1/ft/FPS); q,yy=clip(Gy,y,idx); it=lambda v:np.stack([np.interp(idx,np.arange(len(v)),v[:,i]) for i in range(v.shape[1])],1)
    r=it(root); hh=np.interp(idx,np.arange(len(hd)),hd); off=it(H-root); cc,ss=np.cos(hh),np.sin(hh); off=np.stack([off[:,0]*cc+off[:,1]*ss,-off[:,0]*ss+off[:,1]*cc],1); i=np.round(idx).astype(int)
    d=dict(f=f,tag=tag,kind=kind,loop=0,n=len(idx),q=q,y=yy,r=r-r[0],h=hh,off=off,c=con[0][i]+2*con[1][i])
    if tag==3:
        t=P['RightToeBase']*k; v=np.linalg.norm(np.gradient(gaussian_filter1d(t,.01/ft,axis=0),axis=0),axis=1)/ft; b=int(v.argmax()); d['hit']=(b-a0)*ft*FPS; print(f,'hit frame %.1f of %d foot %.1f m/s'%(d['hit'],d['n'],v[b]))
    return d
def cyc(f,kind):
    G,P,y,ft,st=gl(f); k=.93/st; H=P['Hips'][:,[0,2]]*k; h=np.unwrap(heading(G)); n=len(h); T=np.arange(n); hd=np.polyval(np.polyfit(T,h,1),T); fw=np.stack([np.cos(hd),np.sin(hd)],1); rel=sm(((P['RightFoot']-P['LeftFoot'])[:,[0,2]]*fw).sum(1)*k); w=int(.15/ft)
    pk=[i for i in range(4,n-4) if rel[i]==rel[max(0,i-w):i+w+1].max() and rel[i]>.2]; zc=[i for i in range(4,n-5) if rel[i]<0<=rel[i+1]]; dc=[i for i in range(4,n-5) if rel[i]>0>=rel[i+1]]; G=smooth(G,ft); Gy=yawed(G,hd); Q=quat(local(Gy)); best=None
    for A in range(3,n-10):
        for B in range(A+int(.5/ft),min(n-3,A+int(1.25/ft))):
            if A%3 or B%2: continue
            if np.sign(rel[A+2]-rel[A-2])!=np.sign(rel[B+2]-rel[B-2]): continue
            e=(1-np.abs((Q[:,A]*Q[:,B]).sum(-1))).sum()+(1-np.abs((Q[:,A+2]*Q[:,B+2]).sum(-1))).sum()
            if best is None or e<best[0]: best=(e,A,B)
    e,A,B=best; per=(B-A)*ft; N=max(8,int(round(per*FPS))); idx=A+np.arange(N)/N*(B-A); q,yy=clip(Gy,y,idx); qe,ye=clip(Gy,y,np.array([float(B)])); u=np.arange(N)/N; s=np.sign((qe*q[:,:1]).sum(-1,keepdims=True)); q=q+(q[:,:1]-qe*s)*(u-.5)[None,:,None]; q/=np.linalg.norm(q,axis=-1,keepdims=True); yy=yy+(yy[0]-ye[0])*(u-.5)
    D=H[B]-H[A]; L=np.hypot(*D); dr=np.arctan2(D[1],D[0]); lin=H[A]+np.outer((np.arange(n)-A)/(B-A),D); of=H-lin; oi=np.stack([np.interp(idx,T,of[:,0]),np.interp(idx,T,of[:,1])],1); oi-=oi.mean(0); h0=hd[(A+B)//2]; c,s2=np.cos(h0),np.sin(h0); off=np.stack([oi[:,0]*c+oi[:,1]*s2,-oi[:,0]*s2+oi[:,1]*c],1)
    con=[]
    for side in('Right','Left'):
        F=P[side+'Foot']*k; sp=np.linalg.norm(np.gradient(gaussian_filter1d(F,.012/ft,axis=0),axis=0),axis=1)/ft; lo=np.percentile(F[:,1],4); con.append(((sp<(.75 if kind=='walk' else 1.1))&(F[:,1]<lo+.09)).astype(int))
    i=np.round(idx).astype(int); a=dr-h0; print('loop',f,'%.2fs %.2fm %.1f m/s drift %.0f mismatch %.4f'%(per,L,L/per,np.degrees(np.arctan2(np.sin(a),np.cos(a))),e)); r=np.outer(np.arange(N)/N*L,[1,0]); return dict(f=f+'c',tag=0,kind=kind,loop=L,n=N,q=q,y=yy,r=r,h=np.zeros(N),off=off*0+off,c=con[0][i]+2*con[1][i])
def eul(x,y,z):
    a,b,c,d,e,f=np.cos(x/2),np.cos(y/2),np.cos(z/2),np.sin(x/2),np.sin(y/2),np.sin(z/2); return np.stack([d*b*c+a*e*f,a*e*c-d*b*f,a*b*f-d*e*c,a*b*c+d*e*f],-1)
def stand(kind):   # standing around, made by hand: breathing, weight from one leg to the other, arms that hang or rest on the hips
    n=210; t=np.arange(n)/n*2*np.pi; z=np.zeros(n); o=lambda v:np.full(n,float(v)); w=np.sin(t)*.7+.3*np.sin(2*t+1); br=np.sin(t*2); q=np.zeros((15,n,4)); hips=kind==1; low=kind==2; ln=.05+low*.1
    q[0]=eul(w*.035,.05*np.sin(t+.6),o(-.02-low*.06)); q[1]=eul(-w*.03,z,-o(ln*.5)-br*.008); q[2]=eul(-w*.022,.06*np.sin(t+2),-o(ln*.6)+br*.014); q[3]=eul(z,z,o(ln)); q[4]=eul(z,z,z)
    k=.1+low*.28; 
    for th,sh,ft,sg in((5,6,7,1),(8,9,10,-1)):
        kn=k+.07*np.maximum(0,sg*w); q[th]=eul(-sg*o(.075+low*.05)-w*.035,-sg*o(.16),kn*.52+.02+low*.06); q[sh]=eul(z,z,-kn); q[ft]=eul(sg*o(.05),z,kn*.48)
    for ar,fo,sg in((11,12,1),(13,14,-1)):
        if hips: q[ar]=eul(-sg*o(.78)+w*.02,sg*o(-.55),o(-.42)+br*.02); q[fo]=eul(sg*o(.55),z,o(1.55))
        else: q[ar]=eul(-sg*(o(.13+low*.06)+br*.012),sg*o(.15),.03+low*.2+.05*np.sin(t+sg)); q[fo]=eul(z,z,.28+low*.35+.05*np.sin(t*2+sg))
    y=o(-.004-low*.028)-.004*np.abs(w); return dict(f='stand%d'%kind,tag=2,kind='idle',loop=0,n=n,q=q,y=y,r=np.zeros((n,2)),h=z,off=np.stack([z+.005,w*.02],1),c=np.full(n,3))
if __name__=='__main__':
    D=[]
    for c in CY: D.append(cyc(*c))
    for f,t,k,a,b in C: D.append(one(f,t,k,a,b))
    D+=[stand(0),stand(1),stand(2)]
    b16=lambda v,s:np.clip(np.round(np.asarray(v)*s),-32767,32767).astype('<i2')
    Q=np.concatenate([d['q'].transpose(1,0,2) for d in D]); Q=Q*np.where(Q[...,3:]<0,-1,1); n=len(Q); H=np.concatenate([np.arctan2(np.sin(d['h']),np.cos(d['h'])) for d in D])
    m=np.concatenate([b16(np.concatenate([d['y'] for d in D]),8000)[:,None],b16(np.concatenate([d['off'] for d in D]),8000),b16(np.concatenate([d['r'] for d in D]),700),b16(H,10000)[:,None],np.concatenate([d['c'] for d in D]).astype('<i2')[:,None]],1)
    raw=np.concatenate([b16(Q[...,:3],32767).reshape(n,45),m],1).T.astype('<i2').tobytes(); clips=[[d['n'],d['tag'],round(float(d['loop']),3),round(float(d.get('hit',0)),1),d['f'],d['kind']] for d in D]
    print('frames',n,'seconds',n/30,'bytes',len(raw)); open('/home/claude/touchline/src/moves.js','w').write("// Captured movement at 30 frames a second: 15 joints, hips, path, facing and which feet are down. Built by tools/mocap/db.py from the CMU\n// Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, free for any use, funded by NSF EIA-0196217), BVH conversion by B. Hahne.\n// clip: frames, tag (1 defending, 2 standing, 3 kick), length of a closed loop, frame of the strike, source, kind\nexport const CLIP = "+json.dumps(clips,separators=(',',':'))+";\nexport const DATA = '"+base64.b64encode(raw).decode()+"';\n")
    for kind in ('walk','run','def','side','back','turn','idle','kick'): 
        c=np.concatenate([d['c'] for d in D if d['kind']==kind]); print(kind,len(c),'right down %.2f left %.2f none %.2f'%((c&1).mean(),(c>>1).mean(),(c==0).mean()))
