import numpy as np, re
def load(f):
    T=open(f'/home/claude/mocap/b/{f}.bvh').read().split('MOTION'); J=[];st=[];cur=None
    for ln in T[0].splitlines():
        t=ln.split()
        if not t: continue
        if t[0] in('ROOT','JOINT'): J.append(dict(n=t[1],p=st[-1] if st else -1,off=None,ch=[])); cur=len(J)-1
        elif t[0]=='End': J.append(dict(n='End',p=st[-1],off=None,ch=[])); cur=len(J)-1
        elif t[0]=='{': st.append(cur)
        elif t[0]=='}': st.pop()
        elif t[0]=='OFFSET': J[cur]['off']=np.array(list(map(float,t[1:4])))
        elif t[0]=='CHANNELS': J[cur]['ch']=t[2:]
    L=T[1].strip().splitlines(); ft=float(L[1].split()[-1]); D=np.array([list(map(float,l.split())) for l in L[2:]]); return J,ft,D
def rot(ax,a):
    c,s=np.cos(a),np.sin(a); z=np.zeros_like(a); o=np.ones_like(a)
    M={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax]
    return np.moveaxis(np.array(M),2,0)
def fk(f):
    J,ft,D=load(f); n=len(D); G=[];P=[];k=0
    for j in J:
        R=np.repeat(np.eye(3)[None],n,0); pos=np.repeat(j['off'][None],n,0).astype(float)
        for c in j['ch']:
            v=D[:,k];k+=1
            if c.endswith('position'): pos[:,'XYZ'.index(c[0])]=v if c[0]!='q' else v
            else: R=R@rot(c[0],np.radians(v))
        if j['p']<0: G.append(R);P.append(pos)
        else: G.append(G[j['p']]@R);P.append(P[j['p']]+np.einsum('nij,nj->ni',G[j['p']],pos))
    S=.056444  # CMU units to metres
    return {j['n'] if j['n']!='End' else f'End{i}':(G[i],P[i]*S) for i,j in enumerate(J)},ft
