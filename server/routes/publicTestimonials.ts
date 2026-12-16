import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getServerDb } from '../services/adminFirebase.js';

const router=Router();
const limiter=rateLimit({windowMs:15*60*1000,limit:5,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'RATE_LIMIT_EXCEEDED'}});
function clean(value:unknown,min:number,max:number):string|null {
  if(typeof value!=='string')return null;
  const trimmed=value.trim();
  return trimmed.length>=min&&trimmed.length<=max?trimmed:null;
}
router.post('/public/testimonials',limiter,async(req,res)=>{
  const body=req.body;
  if(!body||typeof body!=='object'||Array.isArray(body))return res.status(400).json({error:'INVALID_PAYLOAD'});
  if(Buffer.byteLength(JSON.stringify(body),'utf8')>8192)return res.status(413).json({error:'PAYLOAD_TOO_LARGE'});
  if(Object.keys(body).some(k=>!['name','location','comment','rating','website'].includes(k)))return res.status(400).json({error:'INVALID_PAYLOAD'});
  if(body.website!==undefined&&body.website!=='')return res.status(400).json({error:'INVALID_PAYLOAD'});
  const name=clean(body.name,2,100),location=clean(body.location,2,150),comment=clean(body.comment,10,1000),rating=body.rating;
  if(!name||!location||!comment||!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({error:'INVALID_FIELDS'});
  try{
    const db=getServerDb();
    const config=await db.collection('site_settings').doc('public_config').get();
    const ownerId=config.data()?.ownerId;
    if(typeof ownerId!=='string'||!ownerId||ownerId.length>128||ownerId.includes('/'))return res.status(503).json({error:'TARGET_UNAVAILABLE'});
    const owner=await db.collection('users').doc(ownerId).get();
    if(!owner.exists)return res.status(503).json({error:'TARGET_UNAVAILABLE'});
    const now=Date.now();
    await db.collection('testimonials').add({userId:ownerId,name,location,comment,rating,status:'pending',createdAt:now,updatedAt:now});
    return res.status(201).json({success:true});
  }catch{
    return res.status(503).json({error:'TESTIMONIAL_UNAVAILABLE'});
  }
});
export default router;
