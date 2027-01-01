// The visitor can contact RA even if the optional ERP intake is offline.
// No automatic retries: a timeout may have occurred after the server committed.
export async function captureLead(payload,{network=fetch,deadline=5000}={}){
 if(!payload.turnstileToken)return false;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),deadline);
 try{
  const response=await network('/api/public/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,signal:controller.signal});
  if(response.status!==201)return false;
  const result=await response.json();return result?.success===true;
 }catch{return false;}finally{clearTimeout(timer);}
}
export function whatsappUrl(phone,data){
 const number=/^55\d{10,11}$/.test(phone)?phone:'5534992609206';
 const msg=`Olá! Meu nome é ${data.name}.\nPreciso de um serviço de: ${data.serviceType}.\nEndereço: ${data.address}\nTelefone: ${data.phone}`;
 return 'https://wa.me/'+number+'?text='+encodeURIComponent(msg);
}
export function submitContact({payload,phone,open,capture=captureLead}){
 // Open from the submit event, before awaiting the network.
 const pending=capture(payload);
 open(whatsappUrl(phone,payload));
 return pending;
}
