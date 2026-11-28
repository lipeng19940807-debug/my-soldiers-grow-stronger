import {deploymentView} from './field-geometry.js';

export function formationCells(width,height,wideField=false,site=null){
 const view=deploymentView({width,height,wideField,site});
 const left=view.x+view.width*.105;
 const top=view.y+view.height*.228;
 const columnWidth=view.width*(.431-.105)/3;
 const rowHeight=view.height*.185;
 const gapX=view.width*.011,gapY=view.height*.018;
 return Array.from({length:9},(_,slot)=>({
  x:left+(slot%3)*columnWidth,
  y:top+Math.floor(slot/3)*rowHeight,
  width:columnWidth-gapX,
  height:rowHeight-gapY,
 }));
}

// Split the deployed enemy roster into readable groups with real spawn positions.
export function enemySquadLayout(units){
 const byType=new Map();
 for(const unit of units){
  const group=byType.get(unit.type)??[];
  group.push(unit);
  byType.set(unit.type,group);
 }
 const groups=[...byType.values()].sort((a,b)=>{
  const rank=unit=>unit.kind==='shield'?0:unit.ranged?2:1;
  return rank(a[0])-rank(b[0])||a[0].type-b[0].type;
 });
 while(groups.length<9){
  const largest=groups.reduce((big,group)=>group.length>big.length?group:big,[]);
  if(largest.length<=140)break;
  const i=groups.indexOf(largest);
  groups.splice(i+1,0,largest.splice(Math.ceil(largest.length/2)));
 }
 const occupied=new Set();
 return groups.map((group,index)=>{
  const unit=group[0],col=unit.kind==='shield'?2:unit.ranged?0:1;
  const lane=[1,0,2][index%3];
  const order=[lane*3+col,3+col,col,6+col,4,5,3,1,2,0,7,8,6];
  const slot=order.find(i=>!occupied.has(i));
  if(slot!==undefined)occupied.add(slot);
  return {slot,group};
 });
}

export function formationPosition(cell,index,count){
 const columns=Math.ceil(Math.sqrt(count*cell.width/cell.height));
 const rows=Math.ceil(count/columns);
 const row=Math.floor(index/columns);
 const inRow=Math.min(columns,count-row*columns);
 const spacingX=Math.min(23,cell.width*.8/columns);
 const spacingY=Math.min(25,cell.height*.8/rows);
 return {
  x:cell.x+cell.width/2+(index%columns-(inRow-1)/2)*spacingX,
  y:cell.y+cell.height/2+(row-(rows-1)/2)*spacingY,
 };
}
