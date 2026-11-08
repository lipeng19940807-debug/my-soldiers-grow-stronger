from PIL import Image
im=Image.open('/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-battlefield/source/qa/journey-continuity/taptap/soldiers-0.6.2-test.1-qa14-qr.png').convert('RGB')
n=41
m=[[sum(im.getpixel((int((x+.5)*im.width/n),int((y+.5)*im.height/n))))<384 for x in range(n)] for y in range(n)]
f=[[False]*n for _ in range(n)]
for ox,oy in [(0,0),(n-7,0),(0,n-7)]:
 for y in range(max(0,oy-1),min(n,oy+8)):
  for x in range(max(0,ox-1),min(n,ox+8)):f[y][x]=True
for i in range(n):f[6][i]=f[i][6]=True
for y in range(32,37):
 for x in range(32,37):f[y][x]=True
bits=0
for i in range(15):
 y=i if i<6 else i+1 if i<8 else n-15+i
 bits|=int(m[y][8])<<i;f[y][8]=True
 x=n-i-1 if i<8 else 15-i if i<9 else 14-i
 f[8][x]=True
f[n-8][8]=True
matches=[]
for val in range(32):
 d=val<<10
 while d.bit_length()>=11:d^=0x537<<(d.bit_length()-11)
 fmt=((val<<10)|d)^0x5412
 if fmt==bits:matches.append(val)
assert len(matches)==1,(bits,matches)
v=matches[0];ec=v>>3;mask=v&7
masks=[lambda r,c:(r+c)%2==0,lambda r,c:r%2==0,lambda r,c:c%3==0,lambda r,c:(r+c)%3==0,lambda r,c:(r//2+c//3)%2==0,lambda r,c:(r*c)%2+(r*c)%3==0,lambda r,c:((r*c)%2+(r*c)%3)%2==0,lambda r,c:((r*c)%3+(r+c)%2)%2==0]
data=[];right=n-1;up=True
while right>0:
 if right==6:right-=1
 for y in (range(n-1,-1,-1) if up else range(n)):
  for x in [right,right-1]:
   if not f[y][x]:data.append(int(m[y][x])^int(masks[mask](y,x)))
 up=not up;right-=2
words=[sum(data[i+j]<<(7-j) for j in range(8)) for i in range(0,len(data)-7,8)]
blocks,size={1:(2,68),0:(4,27),3:(4,19),2:(4,15)}[ec]
plain=[]
for b in range(blocks):plain.extend(words[i*blocks+b] for i in range(size))
b=''.join(f'{x:08b}' for x in plain)
pos=0;parts=[];segments=[]
def take(count):
 global pos
 value=int(b[pos:pos+count],2);pos+=count;return value
while True:
 mode=take(4)
 if mode==0:break
 if mode==4:
  count=take(8);value=bytes(take(8) for _ in range(count)).decode()
 elif mode==1:
  count=take(10);left=count;value=''
  while left>=3:value+=str(take(10)).zfill(3);left-=3
  if left:value+=str(take(4 if left==1 else 7)).zfill(left)
 else:raise ValueError(('unexpected mode',mode,pos))
 parts.append(value);segments.append({'mode':mode,'length':count})
print({'version':6,'format_bits_exact':True,'error_level':ec,'mask':mask,'segments':segments,'payload':''.join(parts)})
def mul(a,b):
 out=0
 while b:
  if b&1:out^=a
  b>>=1;a<<=1
  if a&256:a^=0x11d
 return out
for block in range(blocks):
 code=[words[i*blocks+block] for i in range(size)]+[words[size*blocks+i*blocks+block] for i in range(16)]
 x=1
 for power in range(16):
  residue=0
  for value in code:residue=mul(residue,x)^value
  assert residue==0,(block,power,residue)
  x=mul(x,2)
print('All 4 Reed-Solomon blocks verify: 16 zero syndromes each; no correction needed.')
