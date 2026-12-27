import sys; from bake import *; import glob as g, os
for f in sorted(os.path.basename(x)[:-4] for x in g.glob('/home/claude/mocap/b/*.bvh')):
    try:
        G,P,y,ft,st=globals()['glob'](f); h=P['Hips'][:,[0,2]]*.93/st; n=len(h); w=max(3,int(.25/ft)); sm2=lambda v:np.convolve(np.pad(v,(w//2,w-1-w//2),'edge'),np.ones(w)/w,'valid'); hx,hz=sm2(h[:,0]),sm2(h[:,1]); vx,vz=np.gradient(hx)/ft,np.gradient(hz)/ft; v=np.hypot(vx,vz); a=heading(G); rel=np.degrees(np.abs(np.arctan2(np.sin(np.arctan2(vz,vx)-a),np.cos(np.arctan2(vz,vx)-a)))); m=v>.6; tr=np.degrees(np.abs(np.gradient(sm2(a))/ft)); q=np.percentile(v,[5,50,95]); print(f'{f:7} {n*ft:5.1f}s fps{1/ft:4.0f} v {q[0]:.1f}/{q[1]:.1f}/{q[2]:.1f} offaxis {np.median(rel[m]) if m.any() else 0:3.0f}/{np.percentile(rel[m],90) if m.any() else 0:3.0f} turn90 {np.percentile(tr,95):4.0f}')
    except Exception as e: print(f,'ERR',str(e)[:60])
