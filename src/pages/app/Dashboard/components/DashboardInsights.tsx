import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Zap, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import { Button } from '../../../../components/ui/button';

export const DashboardInsights: React.FC = () => {
  return (
    <Card className="border border-slate-200 bg-white text-slate-900 rounded-[2rem] overflow-hidden relative group h-full shadow-xs">
      <CardHeader className="relative z-10 p-8 border-b border-slate-100 bg-slate-50/50">
        <CardTitle className="text-xl font-black tracking-tighter flex items-center gap-3 text-slate-900">
          <div className="p-2 bg-amber-100 rounded-xl border border-amber-200">
            <Zap className="w-5 h-5 text-[#ca8a04] fill-current" />
          </div>
          INSIGHTS TÉCNICOS
        </CardTitle>
      </CardHeader>
      <CardContent className="p-8 relative z-10 space-y-8 bg-white">
        <div className="space-y-4">
          <p className="text-slate-600 text-sm leading-relaxed font-medium">
            "Mantenha seu portfólio web atualizado com fotos de <strong className="text-[#ca8a04]">antes e depois</strong>. Isso transmite transparência e organização, gerando confiança imediata nos novos clientes."
          </p>
          <Link to="/app/portfolio">
            <Button variant="secondary" size="sm" className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl h-10 px-6 border border-slate-200">
              Atualizar Portfólio <ArrowRight className="w-4 h-4 ml-2 text-[#ca8a04]" />
            </Button>
          </Link>
        </div>

        <div className="border-t border-sky-900/50 pt-5">
          <p className="text-sm font-bold text-slate-200">Relatórios e indicadores</p>
          <p className="mt-2 text-xs text-slate-400">Acompanhe os pagamentos registrados, orçamentos e ordens concluídas nos módulos correspondentes.</p>
          <Link to="/app/financial" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-sky-300">Consultar financeiro <ArrowRight className="h-4 w-4"/></Link>
        </div>
      </CardContent>
    </Card>
  );
};
