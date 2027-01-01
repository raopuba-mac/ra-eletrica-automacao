import {forwardSiteLead,type LeadGatewayEnv} from '../../../cloudflare/site-leads';

// Only this API route is invoked; other site paths remain static.
// All authentication/Turnstile verification and write authorization remain
// in the ERP Worker. No database credentials are included in this project.
export const onRequest=({request,env}:{request:Request;env:LeadGatewayEnv})=>forwardSiteLead(request,env);
