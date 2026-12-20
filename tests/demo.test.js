const {make,ok,res}=require('./harness');
const {w,E,$,set,fill,blobs}=make();
try{
ok('boots in demo mode without Supabase config',E('MODE')=='demo'&&$('#auth').hidden);

ok('seed 21 products',E('S.products.length')==21);
ok('overview KPIs render',!!$('#k0')&&$('#c1'));
E("go('pr')");ok('table rows',w.document.querySelectorAll('#pl tr').length==22);
// add product
E("prodForm()");fill({f1:'Test Item',f2:'TS-1',f3:'d',f6:'10',f7:'20',f8:'5',f9:'3'});E("saveP('')");
ok('add product',E('S.products.length')==22&&E("S.products[0].qty")==3);
E("prodForm()");fill({f1:'Dup',f2:'ts-1',f6:'1',f7:'2',f8:'1'});E("saveP('')");
ok('duplicate SKU rejected (case-insens.)',E('S.products.length')==22&&/exists/.test($('#er').textContent));E('close_()');
E("prodForm()");fill({f1:'Neg',f2:'NG-1',f6:'-5',f7:'2',f8:'1'});E("saveP('')");ok('negative price rejected',E('S.products.length')==22);E('close_()');
const id=E('S.products[0].id');E(`prodForm('${id}')`);set('f1','Renamed');E(`saveP('${id}')`);ok('edit',E('S.products[0].name')=='Renamed');
// status
ok('status low',E("st({qty:3,thr:5,arch:false})")=='low'&&E("st({qty:0,thr:5})")=='out'&&E("st({qty:9,thr:5})")=='in');
// movements
E(`mvForm('${id}')`);set('m2','out');set('m3','10');E('saveM()');ok('negative stock blocked',E('S.products[0].qty')==3&&/negative/.test($('#er').textContent));
set('m3','4');set('m2','in');set('m4','test');E('saveM()');ok('stock in',E('S.products[0].qty')==7&&E('S.moves[0].prev')==3&&E('S.moves[0].next')==7);
E(`mvForm('${id}')`);set('m2','out');set('m3','2');E('saveM()');ok('stock out',E('S.products[0].qty')==5);
E(`mvForm('${id}')`);set('m2','adj');set('m3','12');E('saveM()');ok('adjust',E('S.products[0].qty')==12);
// valuation
ok('valuation',E("act().reduce((s,p)=>s+p.qty*p.cost,0)")==E("S.products.filter(p=>!p.arch).reduce((s,p)=>s+p.qty*p.cost,0)"));
// search/filter/sort
E("F.q='mouse'");ok('search name',E('list().length')==1);E("F.q='el-00'");ok('search sku',E('list().length')==5);E("F.q=''");
E("F.st='out'");ok('filter out',E('list().every(p=>p.qty==0)&&list().length==2'));E("F.st='low'");ok('filter low',E('list().every(p=>st(p)==\"low\")&&list().length>0'));E("F.st=''");
E("F.c='C1'");ok('filter cat',E('list().every(p=>p.cat==\"C1\")'));E("F.c='';F.so='pd'");ok('sort price desc',E('list()[0].price>=list()[1].price'));E("F.so='name'");
E("F.grid=true;draw()");ok('grid view',!!$('#pl .cards'));E("F.grid=false;draw()");
// detail drawer
E(`det('${id}')`);ok('detail drawer',$('#m').classList.contains('dr')&&/Renamed/.test($('#m').innerHTML));E(`mvForm('${id}')`);ok('drawer->form no crash',!$('#m').classList.contains('dr'));E('close_()');
// archive/delete
E(`arch('${id}')`);ok('archive',E('S.products[0].arch')===true);E(`arch('${id}')`);E(`S.products=S.products.filter(x=>x.id!='${id}');save()`);ok('delete',E('S.products.length')==21);
// CSV injection
E("S.products[0].name='=HYPERLINK(\"x\")';draw()");E("F.q='';draw()");$('#pe').onclick();ok('CSV formula neutralised',blobs.some(b=>b.includes(`"'=HYPERLINK`)));
E("go('mv')");$('#me').onclick();ok('movements CSV',blobs.length==2&&/Stock In/.test(blobs[1]));
// categories
E("catForm()");set('cn','Books');E("catSave('')");ok('cat add',E('S.cats.length')==6);E("catForm()");set('cn','books');E("catSave('')");ok('dup cat rejected',E('S.cats.length')==6);E('close_()');
E("catDel('C1')");ok('cat delete blocked',E('S.cats.length')==6);E("catDel(S.cats[5].id)");ok('unused cat deleted',E('S.cats.length')==5);
// suppliers
E("supForm()");set('s_name','New Sup');set('s_email','bad');E("supSave('')");ok('bad email rejected',E('S.sups.length')==3);set('s_email','a@b.co');E("supSave('')");ok('sup add',E('S.sups.length')==4);
E("supDel('S1')");ok('sup delete blocked',E('S.sups.length')==4);E("supDel(S.sups[3].id)");ok('sup delete ok',E('S.sups.length')==3);
// persistence
const n=E('S.products.length');E('S=null;load()');ok('persistence reload',E('S.products.length')==n&&E('S.sups.length')==3);
// theme + sidebar + reset
$('#th').click();ok('theme dark',w.document.documentElement.dataset.theme=='dark'||w.document.documentElement.dataset.theme=='light');
const t1=w.document.documentElement.dataset.theme;$('#th').click();ok('theme toggles',w.document.documentElement.dataset.theme!=t1);
$('#cl').click();ok('sidebar collapse',$('#sb').classList.contains('col'));
$('#rs').click();ok('reset demo',E('S.products.length')==21);
}catch(e){res.push('EXC '+e.stack.split('\n').slice(0,2).join(' '))}
console.log(res.join('\n'));process.exit(res.some(r=>!r.startsWith('PASS'))?1:0);
