const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,DPR;
const COLS=10,ROWS=17;
let cell=38, board, piece,nextPiece,score,level,paused,fallTimer,lastTime,dropInterval;
const colors=['#d95c48','#55a95c','#efb33d','#55a9d8','#d49b6a','#8c72bd'];
const shapes=[
 [[1,1],[1,1]],
 [[1],[1],[1],[1]],
 [[1,0,0],[1,1,1]],
 [[0,0,1],[1,1,1]],
 [[0,1,1],[1,1,0]],
 [[1,1,0],[0,1,1]],
 [[0,1,0],[1,1,1]]
];
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);cell=Math.min(38,Math.floor((H-150)/ROWS),Math.floor((W-(W<700?140:260))/COLS));}
function randomPiece(){const s=shapes[Math.floor(Math.random()*shapes.length)];return {shape:s.map(r=>r.slice()),color:colors[Math.floor(Math.random()*colors.length)],x:Math.floor((COLS-s[0].length)/2),y:0};}
function init(){board=Array.from({length:ROWS},()=>Array(COLS).fill(null));score=0;level=1;paused=false;piece=randomPiece();nextPiece=randomPiece();updateUI();document.getElementById('gameover').classList.remove('show');}
function updateUI(){document.getElementById('score').textContent=String(score).padStart(3,'0');document.getElementById('level').textContent=level;const p=document.getElementById('preview');p.style.setProperty('--c',nextPiece.color);p.innerHTML='';for(let y=0;y<4;y++)for(let x=0;x<4;x++){const i=document.createElement('i');if(nextPiece.shape[y]&&nextPiece.shape[y][x])i.style.opacity='1';else i.style.opacity='0';p.appendChild(i);} }
function collides(p,dx=0,dy=0,shape=p.shape){for(let y=0;y<shape.length;y++)for(let x=0;x<shape[y].length;x++)if(shape[y][x]){let nx=p.x+x+dx,ny=p.y+y+dy;if(nx<0||nx>=COLS||ny>=ROWS||(ny>=0&&board[ny][nx]))return true;}return false;}
function merge(){piece.shape.forEach((r,y)=>r.forEach((v,x)=>{if(v&&piece.y+y>=0)board[piece.y+y][piece.x+x]={c:piece.color};}));clearLines();piece=nextPiece;piece.x=Math.floor((COLS-piece.shape[0].length)/2);piece.y=0;nextPiece=randomPiece();updateUI();if(collides(piece))endGame();}
function clearLines(){let count=0;for(let y=ROWS-1;y>=0;y--){if(board[y].every(Boolean)){board.splice(y,1);board.unshift(Array(COLS).fill(null));count++;y++;}}if(count){score+=count*100*count;level=1+Math.floor(score/500);toast(count===1?'NICE! HOUSE +10':'ROOM CLEARED!');}}
function endGame(){paused=true;document.getElementById('finalscore').textContent='Score: '+score;document.getElementById('gameover').classList.add('show');}
function move(dx){if(paused)return;if(!collides(piece,dx,0))piece.x+=dx;}
function rotate(){if(paused)return;const r=piece.shape[0].map((_,i)=>piece.shape.map(row=>row[i]).reverse());if(!collides({...piece},0,0,r))piece.shape=r;}
function step(){if(paused)return;if(!collides(piece,0,1))piece.y++;else merge();}
function hardDrop(){if(paused)return;while(!collides(piece,0,1))piece.y++;merge();}
function toast(text){const t=document.getElementById('toast');t.textContent=text;t.classList.add('show');clearTimeout(t.timer);t.timer=setTimeout(()=>t.classList.remove('show'),900);}
function draw(){ctx.clearRect(0,0,W,H);const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#86c8eb');bg.addColorStop(.7,'#bfe1ec');bg.addColorStop(1,'#7f9c66');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 // clouds and distant hills
 ctx.fillStyle='rgba(255,255,255,.72)';ctx.beginPath();ctx.arc(W*.18,105,24,0,7);ctx.arc(W*.18+28,98,32,0,7);ctx.arc(W*.18+65,108,21,0,7);ctx.fill();
 ctx.beginPath();ctx.arc(W*.72,135,22,0,7);ctx.arc(W*.72+26,127,29,0,7);ctx.arc(W*.72+58,136,18,0,7);ctx.fill();
 ctx.fillStyle='#789f66';ctx.beginPath();ctx.moveTo(0,H*.72);ctx.quadraticCurveTo(W*.18,H*.55,W*.38,H*.74);ctx.quadraticCurveTo(W*.55,H*.58,W*.75,H*.72);ctx.quadraticCurveTo(W*.9,H*.58,W,H*.68);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
 const bw=COLS*cell,bh=ROWS*cell,bx=Math.round((W-bw)/2),by=H-bh-58;
 // ground
 ctx.fillStyle='#66864a';ctx.fillRect(0,H-58,W,58);ctx.fillStyle='#5b7842';for(let x=0;x<W;x+=24){ctx.fillRect(x,H-58-(x%3)*3,18,8);}
 // board shadow and frame
 ctx.fillStyle='rgba(42,62,33,.25)';ctx.fillRect(bx+7,by+8,bw,bh);ctx.fillStyle='#4a6337';ctx.fillRect(bx-8,by-8,bw+16,bh+16);
 ctx.fillStyle='#9dbb75';ctx.fillRect(bx-4,by-4,bw+8,bh+8);
 // grid and blocks
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){ctx.fillStyle=(x+y)%2?'#b6c98d':'#c3d19a';ctx.fillRect(bx+x*cell,by+y*cell,cell-1,cell-1);if(board[y][x])drawBlock(bx+x*cell,by+y*cell,board[y][x].c);}
 piece.shape.forEach((r,y)=>r.forEach((v,x)=>{if(v)drawBlock(bx+(piece.x+x)*cell,by+(piece.y+y)*cell,piece.color);}));
 // house silhouette hints in empty lower-right area
 if(W>800){ctx.fillStyle='rgba(251,244,205,.9)';ctx.fillRect(bx+bw+35,by+bh-150,110,150);ctx.fillStyle='#a4573a';ctx.beginPath();ctx.moveTo(bx+bw+20,by+bh-150);ctx.lineTo(bx+bw+90,by+bh-205);ctx.lineTo(bx+bw+160,by+bh-150);ctx.fill();ctx.fillStyle='#6f432f';ctx.fillRect(bx+bw+75,by+bh-72,30,72);}
}
function drawBlock(x,y,c){ctx.fillStyle=c;ctx.fillRect(x+1,y+1,cell-2,cell-2);ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(x+3,y+3,cell-6,5);ctx.fillStyle='rgba(0,0,0,.16)';ctx.fillRect(x+cell-7,y+6,5,cell-8);ctx.fillRect(x+6,y+cell-7,cell-8,5);ctx.strokeStyle='rgba(40,42,25,.25)';ctx.lineWidth=1;ctx.strokeRect(x+1.5,y+1.5,cell-3,cell-3);}
function loop(t){if(!lastTime)lastTime=t;if(t-lastTime>Math.max(180,650-level*45)){step();lastTime=t;}draw();requestAnimationFrame(loop);}
for(const [id,fn] of [['left',()=>move(-1)],['right',()=>move(1)],['rotate',rotate],['drop',hardDrop]])document.getElementById(id).addEventListener('pointerdown',e=>{e.preventDefault();fn();});
addEventListener('keydown',e=>{if(['ArrowLeft','a','A'].includes(e.key))move(-1);if(['ArrowRight','d','D'].includes(e.key))move(1);if(['ArrowUp','w','W'].includes(e.key)) rotate();if(e.key==='ArrowDown')step();if(e.key==='Enter'||e.key===' ')hardDrop();});
// use keydown without preventing normal input where irrelevant
canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingRect?.();});
document.getElementById('restart').addEventListener('click',init);
addEventListener('resize',resize);resize();init();requestAnimationFrame(loop);
