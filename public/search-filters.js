/* Shared search criteria for the server and offline search links. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AutoRotaSearchFilters=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const sellers=['','dealer','private'],uses=['','demo','service','demo-service'];
const terms={
 mobile:{dealer:['Händler','Autohaus','gewerblicher Anbieter'],private:['Privatverkauf','Privatanbieter','Privatverkäufer'],demo:['Vorführwagen','Vorführfahrzeug'],service:['Dienstwagen','Werksdienstwagen','Firmenwagen']},
 scout:{dealer:['Händler','dealer','professionnel','profesional'],private:['Privatanbieter','private seller','particulier','vendedor particular'],demo:['Vorführwagen','demonstration car','véhicule de démonstration','coche de demostración'],service:['Dienstwagen','company car','véhicule de direction','coche de gerencia']},
 coches:{dealer:['profesional','concesionario','compraventa'],private:['vendedor particular','venta particular','particular'],demo:['demostración','vehículo de demostración'],service:['coche de gerencia','vehículo de gerencia','coche de empresa']},
 hero:{dealer:['Händler','Autohaus','dealer'],private:['Privatverkauf','Privatanbieter'],demo:['Vorführwagen','Vorführfahrzeug'],service:['Dienstwagen','Firmenwagen']},
 boncoin:{dealer:['vendeur professionnel','professionnel','concessionnaire'],private:['vendeur particulier','particulier'],demo:['véhicule de démonstration','voiture de démonstration','véhicule de démo'],service:['véhicule de direction','voiture de fonction','véhicule de fonction','véhicule de société']}
};
function queryTerms(c,id){const t=terms[id];if(!t)return [];const group=a=>'('+a.map(s=>'"'+s+'"').join(' OR ')+')';const out=[];if(c.seller&&t[c.seller])out.push(group(t[c.seller]));if(c.use==='demo-service')out.push(group([...t.demo,...t.service]));else if(c.use&&t[c.use])out.push(group(t[c.use]));return out;}
// Deliberately conservative: infer only from explicit indexed seller labels or seller phrases.
// A dealer mentioned in the vehicle's history is not proof of the current seller.
const privatePattern=/(?:\b(?:verkäufer(?:typ)?|anbietertyp|seller(?: type)?|vendeur|vendedor|tipo de vendedor)\s*[:=–-]\s*(?:privat(?:person|anbieter|verkäufer)?|private(?: seller)?|particulier|particular)\b|\b(?:privatverkauf|privatanbieter|privatverkäufer|private seller|private sale|vendeur particulier|vendedor particular|venta particular)\b|(?:^|[·|;•])\s*(?:privat(?:anbieter)?|private seller|particulier|particular)\s*(?=$|[·|;•]))/iu;
const dealerPattern=/(?:\b(?:verkäufer(?:typ)?|anbietertyp|seller(?: type)?|vendeur|vendedor|tipo de vendedor)\s*[:=–-]\s*(?:händler|gewerblich(?:er anbieter)?|dealer|professionnel|profesional|concessionnaire|concesionario)\b|\b(?:gewerblicher anbieter|gewerblicher verkäufer|professional seller|trade seller|car dealer|vendeur professionnel|vendedor profesional)\b|(?:^|[·|;•])\s*(?:händler|dealer|professionnel|profesional|gewerblich)\s*(?=$|[·|;•]))/iu;
const demoPattern=/\b(?:vorführwagen|vorführfahrzeug|demonstration car|demo car|ex-demo|véhicule de démo(?:nstration)?|voiture de démo(?:nstration)?|coche de demostración|vehículo de demostración|carro de demonstração)\b|(?:^|[·|;•])\s*demostración\s*(?=$|[·|;•])/iu;
const servicePattern=/\b(?:dienstwagen|werksdienstwagen|firmenwagen|company car|ex-company car|véhicule de direction|voiture de fonction|véhicule de fonction|véhicule de société|coche de gerencia|vehículo de gerencia|coche de empresa|carro de serviço)\b/iu;
function positive(text,re){const m=text.match(re);if(!m)return false;const before=text.slice(Math.max(0,m.index-32),m.index);return !/\b(?:kein(?:e|en|er|es)?|nicht|no|not|never|non|pas de|sans|nunca|sin)\s+(?:(?:un|une|ein|eine|a|the|de|es)\s+)?$/iu.test(before);}
function classify(text){const dealer=positive(text,dealerPattern),priv=positive(text,privatePattern);return {seller:dealer===priv?null:dealer?'dealer':'private',sellerConflict:dealer&&priv,vehicleUses:[...(positive(text,demoPattern)?['demo']:[]),...(positive(text,servicePattern)?['service']:[])]};}
function match(r,c){if(!c.seller&&!c.use)return 'match';if(!r.listing)return 'unknown';if(c.seller&&r.seller&&r.seller!==c.seller&&!r.sellerConflict)return 'mismatch';const sellerOK=!c.seller||r.seller===c.seller&&!r.sellerConflict;const u=r.vehicleUses||[];const useOK=!c.use||(c.use==='demo-service'?u.includes('demo')||u.includes('service'):u.includes(c.use));return sellerOK&&useOK?'match':'unknown';}
return {sellers,uses,queryTerms,classify,match};
});
