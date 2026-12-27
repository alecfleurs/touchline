from bake import *
import bake
cycle('walk','35_01'); cycle('jog','16_35'); cycle('run','16_45'); cycle('back','136_25'); cycle('sideL','141_33'); cycle('sideR','143_40')
action('idle','113_21',2,6,15,ref=3)
# strike moments: shot 10_06 3.39 s, pass 10_01 4.96 s
G,P,y,ft,st=glob('10_06'); action('shot','10_06',3.39-.46,3.39+.6,30,yaw=np.radians(8))
action('pass','10_01',4.96-.4,4.96+.5,30,yaw=np.radians(15))
action('jump','13_39',.92,2.25,30,ref=1.5)
action('up','139_16',1.75,3.75,30,ref=3.2)
J={}
for k,c in OUT.items():
    q=np.round(c.pop('q').transpose(1,0,2)*32767).astype('<i2'); y=np.round(np.asarray(c.pop('y'))*4000).astype('<i2'); c['q']=base64.b64encode(q.tobytes()).decode(); c['y']=base64.b64encode(y.tobytes()).decode(); J[k]=c
open('/home/claude/touchline/src/clips.js','w').write("// Human motion from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, free for all uses; funded by NSF EIA-0196217),\n// BVH conversion by B. Hahne. Resampled onto our 15 bones: quaternions and hip height as 16-bit numbers.\nexport const CLIPS = "+json.dumps(J,separators=(',',':'))+";\n")
