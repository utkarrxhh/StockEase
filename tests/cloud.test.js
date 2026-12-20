// Tests the cloud code paths against a MOCK Supabase client (not a real Supabase project).
const {make,ok,res}=require('./harness');
const log=[],db={products:[{id:'p1',name:'Real Item',sku:'R-1',description:'',category_id:'c1',supplier_id:'s1',purchase_cost:'100.50',selling_price:'150',quantity:5,reorder_threshold:2,archived:false,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-02T00:00:00Z'}],categories:[{id:'c1',name:'Cat'}],suppliers:[{id:'s1',name:'Sup',company:'Co'}],stock_movements:[]};
let fail=null;
const client={auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(cb){client.cb=cb},signInWithPassword:async({email,password})=>password=='wrongpass1'?{error:{message:'Invalid login credentials'}}:{data:{user:{email}},error:null},signUp:async()=>({data:{session:null},error:null}),signOut:async()=>({error:null}),resetPasswordForEmail:async(e,o)=>{log.push({op:'reset',e});return{error:null}},updateUser:async()=>({error:null})},
 from(t){const o={t,op:'select'},c={select:()=>c,order:()=>c,limit:()=>c,insert:r=>(o.op='insert',o.r=r,c),update:r=>(o.op='update',o.r=r,c),delete:()=>(o.op='delete',c),eq:(k,v)=>(o.id=v,c),then(a,b){log.push({...o});return Promise.resolve(o.op=='select'?{data:db[t],error:null}:fail&&o.op=='insert'?{error:fail}:{error:null}).then(a,b)}};return c},
 rpc:async(n,a)=>{log.push({op:'rpc',n,a});return{data:{},error:null}}};
const cfg='window.STOCKEASE_CONFIG={SUPABASE_URL:"https://t.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"};';
(async()=>{
const {w,E,$,set,fill,tick}=make({config:cfg,supabase:{createClient:()=>client}});await tick();
ok('configured + no session shows sign-in screen',!$('#auth').hidden&&E('MODE')=='demo'&&log.length==0);
set('ae','bad');set('ap','password1');$('#af').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();ok('invalid email rejected locally',/valid email/.test($('#aer').textContent));
set('ae','a@b.co');set('ap','short');$('#af').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();ok('short password rejected locally',/8 characters/.test($('#aer').textContent));
set('ap','wrongpass1');$('#af').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();ok('login error shown',/Invalid login/.test($('#aer').textContent)&&!$('#auth').hidden);
set('ap','goodpass12');$('#af').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();await tick();
ok('login enters cloud mode',E('MODE')=='cloud'&&$('#auth').hidden&&/Signed in/.test($('#bd').textContent));
ok('server rows mapped',E('S.products.length')==1&&E('S.products[0].cost')==100.5&&E('S.products[0].cat')=='c1'&&E('S.cats[0].name')=='Cat');
ok('demo data not shown in cloud mode',E('S.products.some(p=>p.sku=="EL-001")')===false);
log.length=0;
E("prodForm()");fill({f1:'New',f2:'N-1',f6:'5',f7:'9',f8:'2',f9:'4'});E("saveP('')");await tick();await tick();
const ins=log.find(l=>l.op=='insert'&&l.t=='products');ok('insert sent without quantity/user_id',ins&&!('quantity' in ins.r)&&!('user_id' in ins.r)&&/^[0-9a-f-]{36}$/.test(ins.r.id));
ok('opening stock goes through RPC',log.some(l=>l.op=='rpc'&&l.n=='record_stock_movement'&&l.a.p_type=='in'&&l.a.p_quantity==4));
ok('data reloaded after RPC',log.filter(l=>l.op=='select').length>=4);
log.length=0;E("prodForm('p1')");set('f1','Edited');E("saveP('p1')");await tick();
const up=log.find(l=>l.op=='update');ok('update excludes quantity/id',up&&up.id=='p1'&&!('quantity' in up.r)&&!('id' in up.r)&&up.r.name=='Edited');
log.length=0;E("mvForm('p1')");set('m2','out');set('m3','2');set('m4','sale');E('saveM()');await tick();await tick();
ok('movement uses atomic RPC',log.some(l=>l.op=='rpc'&&l.a.p_product_id=='p1'&&l.a.p_type=='out'&&l.a.p_quantity==2&&l.a.p_reason=='sale'));
ok('cloud mode never writes localStorage',w.localStorage.getItem('stockease-demo-v1')===null);
log.length=0;fail={code:'23505',message:'duplicate key value violates unique constraint "products_user_sku_key"'};
E("prodForm()");fill({f1:'Dup',f2:'D-1',f6:'1',f7:'2',f8:'1'});E("saveP('')");await tick();await tick();
ok('DB error shown as friendly toast',/SKU already exists/.test($('#toast').textContent));fail=null;
log.length=0;E("rm('products','p1')");await tick();ok('delete sent',log.some(l=>l.op=='delete'&&l.id=='p1'));
$('#so').click();await tick();await tick();ok('sign out clears data and shows sign-in',!$('#auth').hidden&&E('S.products.length')==0&&E('MODE')=='demo');
log.length=0;$('#ad').click();ok('demo mode restored with sample data',E('MODE')=='demo'&&E('S.products.length')==21&&$('#auth').hidden);
E("prodForm()");fill({f1:'Local',f2:'LC-1',f6:'1',f7:'2',f8:'1',f9:'1'});E("saveP('')");await tick();E("mvForm(S.products[0].id)");set('m3','1');E('saveM()');await tick();
ok('demo edits never touch the database',log.length==0&&w.localStorage.getItem('stockease-demo-v1')!==null);
E("AUTH.show('reset')");set('ae','a@b.co');$('#af').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();ok('password reset requested',log.some(l=>l.op=='reset')&&/reset link/.test($('#aer').textContent));
console.log(res.join('\n'));process.exit(res.some(r=>!r.startsWith('PASS'))?1:0);
})();
