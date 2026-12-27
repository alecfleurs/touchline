# Turns CMU motion capture (free for any use, mocap.cs.cmu.edu) into small clips for the 15-bone player
import sys; sys.path.insert(0,'/home/claude/mocap'); from lib import *; import base64,json
B=np.array([[0,0,1],[0,1,0],[-1,0,0]],float)
def Rx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
QR,QL=Rx(-np.pi/2),Rx(np.pi/2)
NAMES=['Hips','Spine','Spine1','Neck1','Head','RightUpLeg','RightLeg','RightFoot','LeftUpLeg','LeftLeg','LeftFoot','RightArm','RightForeArm','LeftArm','LeftForeArm']
PAR=[-1,0,1,2,3,0,5,6,0,8,9,2,11,2,13]
def Ry(a): c,s=np.cos(a),np.sin(a); z=np.zeros_like(c); o=np.ones_like(c); return np.moveaxis(np.array([[c,z,s],[z,o,z],[-s,z,c]]),2,0)
def glob(f):
    A,ft=fk(f); G=[]
    for i,n in enumerate(NAMES):
        g=A[n][0]; D=np.einsum('ij,njk,lk->nil',B,g@g[0].T,B)
        if i in(11,12): D=D@QR
        if i in(13,14): D=D@QL
        G.append(D[1:])
    P={n:(A[n][1][1:])@B.T for n in('Hips','RightUpLeg','LeftUpLeg','RightFoot','LeftFoot','RightToeBase','RightHand','LeftHand')}
    z=lambda a,b:np.linalg.norm(A[a][1][0]-A[b][1][0]); st=z('RightUpLeg','RightLeg')+z('RightLeg','RightFoot')+.09
    y=(P['RightUpLeg'][:,1]+P['LeftUpLeg'][:,1])/2/st*.93-.93
    fl=min(P['RightFoot'][:,1].min(),P['LeftFoot'][:,1].min()); return np.array(G),P,y,ft,st
def yawed(G,a):  # rotate everything about y so that heading a becomes +x
    n=G.shape[1]; R=Ry(np.broadcast_to(np.asarray(a,float),(n,)).copy()); return np.einsum('nij,bnjk->bnik',R,G)
def heading(G): f=G[0][:,:,0]; return np.unwrap(np.arctan2(f[:,2],f[:,0]))   # facing of the hips
def quat(M):
    m=M; q=np.empty(m.shape[:-2]+(4,)); t=np.trace(m,axis1=-2,axis2=-1)
    K=np.stack([1+m[...,0,0]-m[...,1,1]-m[...,2,2],1-m[...,0,0]+m[...,1,1]-m[...,2,2],1-m[...,0,0]-m[...,1,1]+m[...,2,2],1+t],-1); i=K.argmax(-1); q=np.zeros(m.shape[:-2]+(4,))
    a=lambda r,c:m[...,r,c]
    C=[np.stack([K[...,0],a(0,1)+a(1,0),a(0,2)+a(2,0),a(2,1)-a(1,2)],-1),np.stack([a(0,1)+a(1,0),K[...,1],a(1,2)+a(2,1),a(0,2)-a(2,0)],-1),np.stack([a(0,2)+a(2,0),a(1,2)+a(2,1),K[...,2],a(1,0)-a(0,1)],-1),np.stack([a(2,1)-a(1,2),a(0,2)-a(2,0),a(1,0)-a(0,1),K[...,3]],-1)]
    for k in range(4): q=np.where((i==k)[...,None],C[k],q)
    return q/np.linalg.norm(q,axis=-1,keepdims=True)
def local(G): return np.array([G[i] if PAR[i]<0 else np.einsum('nji,njk->nik',G[PAR[i]],G[i]) for i in range(15)])
def clip(G,y,idx):  # sample at fractional frames
    q=quat(local(G)); 
    for f in range(1,q.shape[1]): s=np.sign((q[:,f]*q[:,f-1]).sum(-1)); s[s==0]=1; q[:,f]*=s[:,None]
    i0=np.clip(np.floor(idx).astype(int),0,q.shape[1]-2); w=(idx-i0)[None,:,None]; o=q[:,i0]*(1-w)+q[:,i0+1]*w; o/=np.linalg.norm(o,axis=-1,keepdims=True); return o,y[i0]*(1-w[0,:,0])+y[i0+1]*w[0,:,0]
from numpy import convolve
sm=lambda v,n=11:np.convolve(np.pad(v,n//2,'edge'),np.ones(n)/n,'valid')
OUT={}
def cycle(name,f,lo=0,hi=None,N=32,want=None):
    G,P,y,ft,st=glob(f); hi=hi or G.shape[1]; h=P['Hips']; a=np.median(heading(G)[lo:hi]); a=heading(G); a=np.polyval(np.polyfit(np.arange(lo,hi),a[lo:hi],1),np.arange(len(a)))
    fw=np.stack([np.cos(a),np.sin(a)],1); rel=((P['RightFoot']-P['LeftFoot'])[:,[0,2]]*fw).sum(1); rt=np.stack([-np.sin(a),np.cos(a)],1)
    if name.startswith('side'): rel=((P['RightFoot']-P['LeftFoot'])[:,[0,2]]*rt).sum(1)
    r=sm(rel); pk=[i for i in range(max(lo,6),min(hi,len(r))-6) if r[i]==r[max(0,i-25):i+26].max() and r[i]>r[lo:hi].mean()]
    G2=yawed(G,a); q=quat(local(G2)); best=None
    for i in range(len(pk)):
        for j in range(i+1,min(i+2,len(pk))):
            d=1-np.abs((q[:,pk[i]]*q[:,pk[j]]).sum(-1)); 
            if best is None or d.sum()<best[0]: best=(d.sum(),pk[i],pk[j])
    _,A,Bf=best; n=Bf-A; idx=A+np.arange(N)/N*n; o,yy=clip(G2,y,idx); ext=min(int(n*.2),G2.shape[1]-2-Bf if G2.shape[1]-2-Bf>0 else 0, )
    # close the loop: spread the mismatch over the cycle
    e,ye=clip(G2,y,np.array([float(Bf)])); s=np.sign((e*o[:,:1]).sum(-1,keepdims=True)); u=(np.arange(N)/N)[None,:,None]; o=o+(o[:,:1]-e*s)*(u-.5); o/=np.linalg.norm(o,axis=-1,keepdims=True); yy=yy+(yy[0]-ye[0])*(np.arange(N)/N-.5)
    disp=h[Bf]-h[A]; L=np.hypot(disp[0],disp[2])*.93/st; dirn=np.degrees(np.arctan2((disp[[0,2]]*rt[A]).sum(),(disp[[0,2]]*fw[A]).sum())); print(f'{name:6} {f} frames {A}-{Bf} period {n*ft:.2f}s stride {L:.2f}m speed {L/(n*ft):.1f} dir {dirn:.0f} mismatch {best[0]:.3f}')
    OUT[name]=dict(n=N,len=round(L,3),per=round(n*ft,3),q=o,y=yy)
def action(name,f,t0,t1,fps=30,ref=None,yaw='hips',mirror=False,flat=False):
    G,P,y,ft,st=glob(f); a=heading(G); i0=int(t0/ft); i1=min(int(t1/ft),G.shape[1]-2); r=int(ref/ft) if ref else i0
    A=a if flat else np.full(G.shape[1],a[r] if yaw=='hips' else yaw); idx=np.arange(i0,i1,1/ft/fps); o,yy=clip(yawed(G,A),y,idx); OUT[name]=dict(n=len(idx),fps=fps,q=o,y=yy); print(name,f,len(idx),'frames y',yy.min().round(2),yy.max().round(2))
if __name__=='__main__':
    for f in('10_01','10_02','10_03','10_05','10_06','11_01'):   # strike moment = fastest right foot
        G,P,y,ft,st=glob(f); v=np.linalg.norm(np.gradient(P['RightToeBase'],axis=0),axis=1)/ft; k=sm(v).argmax(); d=np.gradient(P['RightToeBase'],axis=0)[k]; h=np.linalg.norm(np.gradient(P['Hips'][:,[0,2]],axis=0),axis=1)/ft; print(f,'strike %.2fs foot %.1f m/s dir %.0f hips dir %.0f run-up %.1f m/s len %.1f'%(k*ft,v[k],np.degrees(np.arctan2(d[2],d[0])),np.degrees(heading(G)[k]),h[max(0,k-40)],len(v)*ft))
    for a in[('walk','35_01'),('jog','35_17'),('jog2','35_22'),('run','143_01'),('run2','16_45'),('back','141_31'),('side','141_33'),('side2','143_40'),('backb','143_39')]:
        try: cycle(*a)
        except Exception as e: print(a,'ERR',e)
