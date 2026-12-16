import React from 'react';
import { Button } from '../../../../components/ui/button';
import { Download, Upload, ShieldCheck, Share2 } from 'lucide-react';
import { BackupPreviewSummary } from '../types/settings.types';
import { RestoreConfirmationModal } from './RestoreConfirmationModal';

interface SettingsBackupProps {
  onExportBackup: () => void;
  backupFile: File | null;
  canShareBackup: boolean;
  isExporting: boolean;
  isSharing: boolean;
  backupMessage: string;
  onShareBackup: () => void;
  onDownloadBackup: () => void;
  onDiscardBackup: () => void;
  onImportBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isModalOpen: boolean;
  onCloseModal: () => void;
  onConfirmRestore: () => void;
  importPreview: BackupPreviewSummary | null;
  isRestoring: boolean;
}

export const SettingsBackup: React.FC<SettingsBackupProps> = ({
  onExportBackup,
  backupFile, canShareBackup, isExporting, isSharing, backupMessage,
  onShareBackup, onDownloadBackup, onDiscardBackup,
  onImportBackup,
  isModalOpen,
  onCloseModal,
  onConfirmRestore,
  importPreview,
  isRestoring,
}) => {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 uppercase tracking-tight italic flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            Cópia de Segurança & Exportação V2
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Gere cópias de segurança dos registros do RA ERP contendo Clientes, Leads, Orçamentos, Ordens de Serviço, Agenda, Serviços, Portfólio, Configurações do Site e Lançamentos Financeiros.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={onExportBackup}
          disabled={isExporting || isSharing}
          className="h-14 bg-white border-slate-200 text-slate-700 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-slate-50 transition shadow-xs"
        >
          <Download className="w-4 h-4 mr-2 text-emerald-600" /> {isExporting ? 'Preparando backup...' : 'Exportar Dados (Backup V2 JSON)'}
        </Button>

        <div className="relative">
          <input
            type="file"
            accept=".json"
            onChange={onImportBackup}
            id="import-backup-file"
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => document.getElementById('import-backup-file')?.click()}
            className="h-14 w-full bg-white border-slate-200 text-slate-700 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-slate-50 transition shadow-xs"
          >
            <Upload className="w-4 h-4 mr-2 text-blue-600" /> Conferir Backup V2
          </Button>
        </div>
      </div>

      {backupFile && (
        <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-3">
          <p className="font-bold text-sm text-slate-900 break-all">{backupFile.name}</p>
          <p className="text-xs text-slate-600">{(backupFile.size / 1024).toFixed(1)} KB · JSON · Contém dados privados. Guarde em local seguro.</p>
          {canShareBackup && (
            <Button type="button" onClick={onShareBackup} disabled={isSharing || isExporting} className="w-full min-h-12 whitespace-normal">
              <Share2 className="w-4 h-4 mr-2" /> {isSharing ? 'Compartilhando...' : 'Compartilhar / Salvar em Arquivos'}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onDownloadBackup} disabled={isSharing || isExporting} className="w-full min-h-12">
            <Download className="w-4 h-4 mr-2" /> Baixar JSON
          </Button>
          <Button type="button" variant="ghost" onClick={onDiscardBackup} disabled={isSharing || isExporting} className="w-full">Fechar arquivo preparado</Button>
          <p className="text-xs text-slate-600">No iPad ou iPhone, escolha Salvar em Arquivos no menu de compartilhamento, se disponível. Em outros navegadores, use Baixar JSON.</p>
        </div>
      )}
      {backupMessage && <p role="status" className="text-xs text-slate-700 break-words">{backupMessage}</p>}

      <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider text-center">
        A conferência valida o arquivo e compara os registros com sua conta, sem alterar o banco. Recuperação de dados ausentes ainda em homologação.
      </p>

      {/* Confirmation Modal */}
      <RestoreConfirmationModal
        isOpen={isModalOpen}
        onClose={onCloseModal}
        onConfirm={onConfirmRestore}
        preview={importPreview}
        isRestoring={isRestoring}
      />
    </div>
  );
};
