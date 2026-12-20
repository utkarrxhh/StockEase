const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),res=[];
exports.res=res;exports.ok=(n,c)=>res.push((c?'PASS ':'FAIL ')+n);
exports.make=(o={})=>{
  let html=fs.readFileSync(root+'/index.html','utf8'),blobs=[];
  html=html.replace('<link rel="stylesheet" href="css/styles.css">','<style>'+fs.readFileSync(root+'/css/styles.css','utf8')+'</style>');
  html=html.replace(/<script src="https:[^>]*><\/script>\n?/g,'');
  html=html.replace(/<script src="(js\/[^"]+)"><\/script>/g,(m,f)=>'<script>'+(f=='js/config.js'&&o.config?o.config:fs.readFileSync(root+'/'+f,'utf8'))+'</script>');
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/',beforeParse(w){
    w.Chart=class{destroy(){}};w.Chart.defaults={font:{},plugins:{tooltip:{},legend:{labels:{}}}};
    w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
    w.Blob=class{constructor(p){blobs.push(p.join(''))}};w.URL.createObjectURL=()=>'blob:x';w.HTMLAnchorElement.prototype.click=function(){};
    if(o.supabase)w.supabase=o.supabase;w.addEventListener('error',e=>res.push('JSERR '+e.message));}});
  const w=dom.window,$=s=>w.document.querySelector(s);
  return{w,blobs,$,E:s=>w.eval(s),set:(id,v)=>{$('#'+id).value=v},fill(x){for(const k in x)$('#'+k).value=x[k]},tick:()=>new Promise(r=>setTimeout(r,20))};
};
