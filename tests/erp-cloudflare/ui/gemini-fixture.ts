// Local deterministic fake, no external calls. Original route validation is exercised.
export const geminiService = {
  analyzeCommercialCopilot:async(_input:any)=>({summary:'Análise fictícia',priorityActions:[],recommendations:[]}),
  extractVoiceBudget:async(_text:string)=>({description:'Orçamento fictício',items:[],remarks:'',includesMaterial:false,discount:0})
};
