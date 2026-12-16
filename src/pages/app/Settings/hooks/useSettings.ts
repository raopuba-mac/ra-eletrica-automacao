import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../../../components/AuthProvider';
import { settingsService } from '../services/settingsService';
import { SettingsFormData, BackupPreviewSummary } from '../types/settings.types';

export function useSettings() {
  const { user } = useAuth();
  const [form, setForm] = useState<SettingsFormData>({
    name: '',
    companyName: '',
    phone: '',
    whatsappInfo: '',
    websiteSlug: '',
    bio: '',
  });
  const [loading, setLoading] = useState(true);

  // Prepare first, then use a second explicit click for Web Share's user activation.
  const [preparedBackup, setPreparedBackup] = useState<{ uid: string; file: File } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const exportLock = useRef(false);
  const shareLock = useRef(false);
  const activeUid = useRef(user?.uid);
  activeUid.current = user?.uid;
  const backupFile = preparedBackup?.uid === user?.uid ? preparedBackup?.file ?? null : null;

  useEffect(() => {
    setPreparedBackup(null);
    setBackupMessage('');
  }, [user?.uid]);

  const canShareBackup = (() => {
    if (!backupFile || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
    try { return navigator.canShare({ files: [backupFile] }); }
    catch { return false; }
  })();

  // Backup V2 Modal State
  const [importPreview, setImportPreview] = useState<BackupPreviewSummary | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const restoreLock = useRef(false);

  useEffect(() => {
    async function loadConfig() {
      if (!user) return;
      try {
        const profile = await settingsService.getUserProfile(user.uid, user);
        if (profile) {
          setForm(profile);
        }
      } catch (e) {
        // Error handled in service
      } finally {
        setLoading(false);
      }
    }
    loadConfig();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await settingsService.saveUserProfile(user.uid, form);
      alert('Configurações salvas!');
    } catch (err) {
      // Error handled in service
    }
  };

  const handleExportBackup = async () => {
    if (!user || exportLock.current || shareLock.current) return;
    const uid = user.uid;
    exportLock.current = true;
    setIsExporting(true);
    setPreparedBackup(null);
    setBackupMessage('');
    try {
      const file = await settingsService.exportBackup(uid);
      if (activeUid.current !== uid) return;
      setPreparedBackup({ uid, file });
      setBackupMessage('Arquivo preparado. Escolha Compartilhar / Salvar em Arquivos ou Baixar JSON.');
    } catch (err) {
      if (activeUid.current === uid) setBackupMessage('Não foi possível preparar o backup. Confira sua conexão e tente novamente.');
    } finally {
      exportLock.current = false;
      setIsExporting(false);
    }
  };

  const handleShareBackup = async () => {
    if (!backupFile || !canShareBackup || shareLock.current || exportLock.current) return;
    shareLock.current = true;
    setIsSharing(true);
    try {
      // No network or await before share: preserve transient user activation on iOS.
      await navigator.share({ files: [backupFile] });
      setBackupMessage('Compartilhamento concluído. Confira se o arquivo foi salvo na pasta escolhida.');
    } catch (err: any) {
      setBackupMessage(err?.name === 'AbortError'
        ? 'Compartilhamento cancelado. O arquivo continua disponível.'
        : 'Não foi possível abrir o compartilhamento. Use Baixar JSON ou tente outro navegador.');
    } finally {
      shareLock.current = false;
      setIsSharing(false);
    }
  };

  const handleDownloadBackup = () => {
    if (!backupFile || exportLock.current || shareLock.current) return;
    let url: string | undefined;
    try {
      url = URL.createObjectURL(backupFile);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = backupFile.name;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      try { anchor.click(); } finally { anchor.remove(); }
      setBackupMessage('Download solicitado. Confira a pasta Downloads ou Arquivos. O navegador não informa se o arquivo foi salvo.');
    } catch {
      setBackupMessage('Não foi possível iniciar o download. Tente compartilhar ou usar outro navegador.');
    } finally {
      if (url) {
        const objectUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      }
    }
  };

  const handleDiscardBackup = () => {
    if (shareLock.current || exportLock.current) return;
    setPreparedBackup(null);
    setBackupMessage('');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          if (activeUid.current !== user.uid) throw new Error('Sessão alterada. Selecione o arquivo novamente.');
          const summary = settingsService.parseAndValidateBackup(content, user.uid);
          setImportPreview(summary);
          setIsModalOpen(true);
        } catch (err: any) {
          console.error('Erro ao validar arquivo de backup:', err);
          alert(err.message || 'Erro crítico ao validar o arquivo de backup.');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    } catch (err) {
      console.error('Erro ao ler o arquivo selecionado:', err);
      alert('Não foi possível ler o arquivo de backup selecionado.');
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!user || !importPreview || restoreLock.current) return;
    restoreLock.current = true;
    setIsRestoring(true);
    try {
      const result = await settingsService.importBackup(user.uid, importPreview);
      const labels: Record<string, string> = {
        clients: 'Clientes', leads: 'Leads', quotes: 'Orçamentos',
        serviceOrders: 'Ordens de Serviço', agenda: 'Agenda', services: 'Serviços',
        portfolio: 'Portfólio', site_settings: 'Configurações',
        financial_transactions: 'Financeiro',
      };
      alert([
        'Conferência de backup concluída — nenhum dado alterado.',
        '',
        'Já existentes na conta: ' + result.existingCount,
        'Não encontrados na conta: ' + result.missingCount,
        'Não foi possível conferir: ' + result.unknownCount,
        '',
        ...Object.entries(result.breakdown).map(([name, r]) =>
          (labels[name] || name) + ': ' + r.existing + ' existentes, ' + r.missing + ' ausentes, ' + r.unknown + ' não conferidos'
        ),
        '',
        'A recuperação de registros ausentes exige homologação adicional.',
      ].join('\n'));
      setIsModalOpen(false);
      setImportPreview(null);
    } catch (err: any) {
      console.error('Erro ao restaurar backup:', err);
      alert(err.message || 'Erro durante a conferência do backup.');
    } finally {
      restoreLock.current = false;
      setIsRestoring(false);
    }
  };

  const handleCloseModal = () => {
    if (!isRestoring) {
      setIsModalOpen(false);
      setImportPreview(null);
    }
  };

  const handleSyncData = async () => {
    try {
      await settingsService.forceSyncData();
      alert('Sincronização forçada concluída com sucesso!');
    } catch (err) {
      console.error(err);
      alert('Erro ao tentar forçar a sincronização de dados.');
    }
  };

  const handleDownloadLogo = async () => {
    await settingsService.downloadLogo();
  };

  return {
    user,
    form,
    setForm,
    loading,
    handleSubmit,
    handleExportBackup,
    backupFile,
    canShareBackup,
    isExporting,
    isSharing,
    backupMessage,
    handleShareBackup,
    handleDownloadBackup,
    handleDiscardBackup,
    handleImportBackup,
    handleConfirmRestore,
    handleCloseModal,
    importPreview,
    isModalOpen,
    isRestoring,
    handleSyncData,
    handleDownloadLogo,
  };
}
