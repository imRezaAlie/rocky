"""Generate original, stylized canine sound effects (not sampled dogs). Requires numpy/scipy."""
from pathlib import Path
import wave
import numpy as np
from scipy.signal import butter, sosfilt
ROOT=Path(__file__).resolve().parents[1]/'assets/sounds'; ROOT.mkdir(parents=True,exist_ok=True)
RATE=24000
rng=np.random.default_rng(1996)
def noise(n,lo,hi):
    return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=RATE,output='sos'),rng.normal(size=n))
def env(t,d,attack=.025,decay=.1):
    return np.minimum(1,t/attack)*np.minimum(1,np.maximum(0,(d-t)/decay))
def voiced(d,f0,f1,formants,breath=.4,attack=.025):
    t=np.arange(round(d*RATE))/RATE;n=len(t)
    f=f0+(f1-f0)*t/d+8*np.sin(2*np.pi*14*t)+5*noise(n,15,90)
    phase=2*np.pi*np.cumsum(f)/RATE
    harmonics=sum(np.sin(k*phase+.17*k)/k**.62 for k in range(1,20))
    v=np.zeros(n)
    for center,width,gain in formants:
        v+=gain*sosfilt(butter(2,[center-width,center+width],btype='bandpass',fs=RATE,output='sos'),harmonics)
    v+=breath*noise(n,180,3700)
    return v*env(t,d,attack,.075)*np.exp(-1.1*t/d)
def bark(d=.29,f=185):
    t=np.arange(round(d*RATE))/RATE
    # Sharp aspirated onset, broad resonances, downward pitch and a rough voiced tail.
    v=voiced(d,f*1.45,f*.72,[(480,230,1),(1100,350,.95),(2350,650,.55)],.55,.012)
    v+=noise(len(t),500,4200)*np.exp(-t/.026)*np.minimum(1,t/.004)*.7
    return np.tanh(1.3*v)
def whine(d=.65):
    t=np.arange(round(d*RATE))/RATE; f=430+90*np.sin(np.pi*t/d)-45*t/d+12*np.sin(2*np.pi*6*t)
    phase=2*np.pi*np.cumsum(f)/RATE
    return (.65*np.sin(phase)+.17*np.sin(2*phase)+.075*np.sin(3*phase)+.07*noise(len(t),600,2800))*env(t,d,.13,.18)*(.8+.2*np.sin(2*np.pi*8*t))
def breath(d=.22,low=False):
    t=np.arange(round(d*RATE))/RATE;n=len(t)
    v=noise(n,70,420 if low else 2200)+.3*noise(n,300,1600)
    if low:v+=.22*np.sin(2*np.pi*64*t)*(1+.35*np.sin(2*np.pi*21*t))
    return v*env(t,d,.075,.085)
def cat(*parts):return np.concatenate([np.zeros(round(RATE*p)) if isinstance(p,(int,float)) else p for p in parts])
def write(name,y,level):
    y=cat(.025,y,.055); y=y/(np.max(np.abs(y))+1e-9)*level
    with wave.open(str(ROOT/(name+'.wav')),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes((y*32767).astype('<i2').tobytes())
write('bark',bark(),.72)
write('happy',cat(bark(.20,235),.09,breath(.21),.08,breath(.19)),.63)
write('celebrate',cat(bark(.24,220),.11,bark(.25,205)),.69)
write('whine',whine(),.43)
write('snore',cat(breath(.7,True),.19,breath(.45,True)),.36)
write('yip',bark(.19,335),.54)
write('pant',cat(breath(.19),.08,breath(.2)),.35)
