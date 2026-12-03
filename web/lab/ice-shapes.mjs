export const DEFAULT_ICE='cube';

// Width and height are half-extents in the simulation. Portion sizes set the
// number of visible bodies, independently of the original measurement ledger.
export const iceShapes=[
  {id:'cube',name:'方冰',width:15,height:15,pieceMl:42,piecesPerPortion:1,quantity:1,unit:'cube'},
  {id:'spear',name:'长条冰',width:8.6,height:29,pieceMl:48,piecesPerPortion:1,quantity:1,unit:'cube'},
  {id:'crushed',name:'碎冰',width:5.3,height:6.3,pieceMl:5,piecesPerPortion:7,quantity:1,unit:'serving'},
  {id:'small',name:'小冰块',width:8.4,height:8.1,pieceMl:10,piecesPerPortion:3,quantity:3,unit:'cube'}
].map((shape,code)=>({...shape,code,aspect:shape.height/shape.width}));

const byId=new Map(iceShapes.map(shape=>[shape.id,shape]));
export const iceShapeById=id=>byId.get(id)??iceShapes[0];
export const iceShapeByCode=code=>iceShapes[code]??iceShapes[0];
