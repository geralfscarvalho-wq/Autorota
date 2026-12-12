/* AutoRota | Engine, Portugal 2026 | all amounts EUR. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AutoRota=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const config={year:2026,checked:'2026-12-12',minimum:100,particles:500,particleLimit:0.001,vat:{continental:0.23,madeira:0.22,acores:0.16},
 cc:[[1000,1.09,849.03],[1250,1.18,850.69],[Infinity,5.61,6194.88]],
 env:{WLTP:{gasolina:[[110,.44,43.02],[115,1.10,115.80],[120,1.38,147.79],[130,5.27,619.17],[145,6.38,762.73],[175,41.54,5819.56],[195,51.38,7247.39],[235,193.01,34190.52],[Infinity,233.81,41910.96]],gasoleo:[[110,1.72,11.50],[120,18.96,1906.19],[140,65.04,7360.85],[150,127.40,16080.57],[160,160.81,21176.06],[170,221.69,29227.38],[190,274.08,36987.98],[Infinity,282.35,38271.32]]},NEDC:{gasolina:[[99,4.62,427],[115,8.09,750.99],[145,52.56,5903.94],[175,61.24,7140.17],[195,155.97,23627.27],[Infinity,205.65,33390.12]],gasoleo:[[79,5.78,439.04],[95,23.45,1848.58],[120,79.22,7195.63],[140,175.73,18924.92],[160,195.43,21720.92],[Infinity,268.42,33447.90]]}},
 age:[.10,.20,.28,.35,.43,.52,.60,.65,.70,.75,.80]};
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function num(v,label,min=0,max=1e8){if(v===null||v===undefined||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<min||Number(v)>max)throw Error(label+': indique um valor entre '+min+' e '+max+'.');return Number(v);}
function choice(v,allowed,label){if(!allowed.includes(v))throw Error(label+': opção inválida.');return v;}
function date(v,label){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v)))throw Error(label+': indique uma data válida.');let d=new Date(v+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)throw Error(label+': data inválida.');return d;}
function plusMonths(d,months){const n=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+months,1));let last=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth()+1,0)).getUTCDate();n.setUTCDate(Math.min(last,d.getUTCDate()));return n;}
function reduction(first,at){for(let i=1;i<=10;i++)if(at<=plusMonths(first,i*12))return config.age[i-1];return config.age[10];}
function band(value,table){const b=table.find(x=>value<=x[0]);return value*b[1]-b[2];}
function calculate(s){
 const warnings=[];
 const origin=choice(s.origin,['eu','eu-new','outside'],'Origem');
 const registration=origin==='eu-new'?null:(s.first?date(s.first,'Primeira matrícula'):null);
 if(origin==='eu'&&!registration)throw Error('Indique a data da primeira matrícula definitiva na UE.');
 if(registration&&registration.getUTCFullYear()<1970)throw Error('Veículos anteriores a 1970 não estão abrangidos por este motor.');
 const purchase=date(s.purchase,'Data da compra'), dav=date(s.dav,'Data da DAV');
 if(dav.getUTCFullYear()!==config.year)throw Error('O motor fiscal disponível aplica-se apenas a DAV de 2026.');
 if(purchase>dav||registration&&registration>purchase)throw Error('A primeira matrícula deve preceder a compra, e a compra deve preceder ou coincidir com a DAV.');
 const km=num(s.km,'Quilometragem',0,2000000);
 const newVAT=!registration||purchase<=plusMonths(registration,6)||km<=6000;
 const fuel=choice(s.fuel,['gasolina','gasoleo','ev','hev-g','hev-d','phev-g','phev-d','gn','gpl'],'Motorização');
 let ccTax=0,coTax=0,particles=0,mult=1,age=0,base=0,isv=0,raw=0;
 if(fuel!=='ev'){
 const cc=num(s.cc,'Cilindrada',1,20000), co2=num(s.co2,'CO₂',0,1000);
 const cycle=choice(s.cycle,['WLTP','NEDC'],'Ciclo de homologação');
 const diesel=['gasoleo','hev-d','phev-d'].includes(fuel);
 ccTax=band(cc,config.cc);coTax=band(co2,config.env[cycle][diesel?'gasoleo':'gasolina']);
 if(diesel){const p=choice(s.particles,['yes','no','unknown'],'Partículas');particles=p==='no'?0:config.particles;if(p==='unknown')warnings.push('Partículas desconhecidas: foi incluído o agravamento de 500 € antes da redução. Confirme no COC.');}
 if(fuel.startsWith('phev')||fuel.startsWith('hev')){
 const range=num(s.range,'Autonomia elétrica homologada',0,1000);
 const legacy=origin==='eu'&&registration.getUTCFullYear()>=2015&&registration.getUTCFullYear()<=2020&&range>=25;
 if(fuel.startsWith('phev')&&(legacy||(range>=50&&co2<(s.euro6bis?80:50))))mult=.25;
 else if(fuel.startsWith('hev')&&range>50&&co2<50)mult=.60;
 if(mult===1)warnings.push('A taxa intermédia não foi aplicada: os requisitos indicados não são suficientes.');
 }
 if(fuel==='gn')mult=.40;
 if(origin==='eu')age=reduction(registration,dav);
 base=(ccTax+coTax)*mult+particles;raw=base*(1-age);isv=round(Math.max(config.minimum,raw));
 }
 const override=s.isvOverride!==''&&s.isvOverride!=null;if(override){isv=num(s.isvOverride,'ISV confirmado',0);warnings.push('Foi usado o ISV introduzido manualmente em vez da estimativa automática.');}
 const rate=config.vat[choice(s.region,Object.keys(config.vat),'Região')];
 const costs={transport:num(s.transport,'Transporte'),inspection:num(s.inspection,'Inspeção'),registration:num(s.registration,'Matrícula e registo'),legal:num(s.legal,'Legalização e documentação'),service:num(s.service,'Serviço de importação'),warranty:s.warrantyOn?num(s.warranty,'Garantia'):0,express:s.expressOn?num(s.express,'Express'):0,other:num(s.other,'Outros custos')};
 const extras=round(Object.values(costs).reduce((a,b)=>a+b,0));
 const vatDueBoth=newVAT||origin==='outside';
 const regime=vatDueBoth?'net':choice(s.regime,['gross','normal'],'Regime do vendedor');
 const gross=vatDueBoth?null:num(s.gross,'Preço bruto',0.01);
 const net=vatDueBoth||regime==='normal'?num(s.net,'Preço líquido confirmado',0.01):null;
 if(regime==='normal'&&net>gross)throw Error('O preço líquido da empresa não pode exceder o preço bruto.');
 const duty=origin==='outside'?num(s.duty,'Direitos aduaneiros confirmados'):0;
 if(origin==='outside')warnings.push('Fora da UE: direitos e despesas da base aduaneira são manuais. Não determina origem preferencial, pautas, medidas adicionais nem homologação.');
 const vatExtra=vatDueBoth||regime==='normal'?num(s.vatExtra,'Despesas adicionais incluídas na base de IVA'):0;
 if(vatExtra>extras)throw Error('As despesas na base de IVA não podem exceder os custos adicionais já discriminados.');
 function scenario(company){
 const taxable=vatDueBoth||(company&&regime==='normal');
 const price=taxable?net:gross;
 const vatBase=taxable?round(price+isv+duty+vatExtra):0;
 const vat=round(vatBase*rate);
 const total=round(price+isv+duty+vat+extras);
 let deduction=0;
 if(company&&taxable){
 const percent=num(s.deduction,'Dedução de IVA confirmada (%)',0,100);
 deduction=round(vat*percent/100);
 if(percent>0)warnings.push('Dedução empresarial introduzida pelo utilizador, não validada automaticamente. Confirme o artigo 21.º do CIVA e os limites aplicáveis.');
 }
 return {price,vatBase,vat,duty,isv,extras,total,deduction,economic:round(total-deduction),taxable};
 }
 const individual=scenario(false),company=scenario(true);
 const selected=s.buyer==='company'?company:individual;
 const domestic=s.domestic===''||s.domestic==null?null:num(s.domestic,'Preço comparável em Portugal');
 return {newVAT,regime,rate,individual,company,selected,domestic,savings:domestic===null?null:round(domestic-selected.total),costs,detail:{cc:round(ccTax),co2:round(coTax),particles,mult,age,base:round(base),raw:round(raw),minimum:!override&&fuel!=='ev'&&raw<config.minimum,override},warnings:[...new Set(warnings)]};
}
function finance(total,deposit,months,tan,fees){
 total=num(total,'Total');deposit=num(deposit,'Entrada',0,total);months=num(months,'Prazo',1,120);if(!Number.isInteger(months))throw Error('O prazo deve ser um número inteiro de meses.');tan=num(tan,'TAN',0,100);fees=num(fees,'Encargos iniciais');
 const principal=total-deposit,r=tan/1200,payment=r?principal*r/(1-Math.pow(1+r,-months)):principal/months;
 return {principal:round(principal),payment:round(payment),interest:round(payment*months-principal),fees:round(fees),total:round(deposit+payment*months+fees),creditTotal:round(payment*months+fees)};
}
function listingUrl(value){let u;try{u=new URL(value);}catch{throw Error('Introduza um endereço HTTPS válido.');}const host=u.hostname.toLowerCase();const domains=['mobile.de','autoscout24.com','autoscout24.de','autoscout24.es','autoscout24.fr','autoscout24.it','autoscout24.be','autoscout24.nl','autoscout24.at','autoscout24.pt','coches.net','autohero.com','leboncoin.fr'];if(u.protocol!=='https:'||u.port||u.username||u.password||!domains.some(d=>host===d||host.endsWith('.'+d)))throw Error('Use um link HTTPS do Mobile.de, AutoScout24, Coches.net, Autohero ou Leboncoin.');u.hash='';return u.href;}
/* Parse only structured data supplied by the user or a permitted data provider.
   Never evaluate markup or infer vehicle specifications from marketing text. */
function extractStructured(input){
 if(typeof input!=='string'||input.length>2e6)throw Error('Dados inválidos ou superiores a 2 MB.');let objects=[];
 try{objects.push(JSON.parse(input));}catch{for(const m of input.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{objects.push(JSON.parse(m[1]));}catch{}}}
 let candidates=[];function walk(o,depth=0){if(!o||typeof o!=='object'||depth>30)return;if(Array.isArray(o)){o.forEach(x=>walk(x,depth+1));return;}let type=[o['@type']].flat().filter(Boolean).map(x=>String(x).split('/').pop());if(type.some(t=>['Car','Vehicle','IndividualProduct','Product'].includes(t)))candidates.push(o);Object.values(o).forEach(x=>walk(x,depth+1));}objects.forEach(x=>walk(x));
 const scored=candidates.map(o=>({o,score:(o.vehicleEngine?4:0)+(o.mileageFromOdometer?3:0)+(o.vehicleIdentificationNumber?2:0)+(o.offers?1:0)+(['Car','Vehicle'].some(t=>[o['@type']].flat().includes(t))?5:0)})).sort((a,b)=>b.score-a.score);
 if(!scored.length)throw Error('Não foram encontrados dados estruturados de um veículo. Preencha os campos manualmente.');
 if(scored.length>1&&scored[0].score===scored[1].score&&scored[0].o.name!==scored[1].o.name)throw Error('Foram encontrados vários veículos. Use os dados de um único anúncio.');
 const o=scored[0].o,out={};if(typeof o.name==='string')out.vehicle=o.name.slice(0,160);
 const offer=Array.isArray(o.offers)?o.offers[0]:o.offers;if(offer&&offer.priceCurrency==='EUR'&&offer.price!==''&&Number.isFinite(Number(offer.price))&&Number(offer.price)>0)out.advertisedPrice=Number(offer.price);
 function measured(q,units){if(q&&typeof q==='object'&&units.includes(String(q.unitCode||q.unitText).toLowerCase())&&q.value!==''&&Number.isFinite(Number(q.value))&&Number(q.value)>=0)return Number(q.value);}
 let km=measured(o.mileageFromOdometer,['kmt','km','kilometres','kilometers']);if(km!==undefined)out.km=km;
 let cc=measured(o.vehicleEngine?.engineDisplacement,['cmq','cm3','cm³','cc','ccm']);if(cc!==undefined&&cc>0)out.cc=cc;
 if(typeof o.dateVehicleFirstRegistered==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.dateVehicleFirstRegistered)){try{date(o.dateVehicleFirstRegistered,'data');out.first=o.dateVehicleFirstRegistered;}catch{}}
 if(!Object.keys(out).length)throw Error('O anúncio não contém campos estruturados utilizáveis.');return out;
}
return {config,calculate,finance,listingUrl,extractStructured,plusMonths,reduction,band,round};
});
