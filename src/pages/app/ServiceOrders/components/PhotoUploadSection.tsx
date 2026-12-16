import React, { useState, useRef } from 'react';
import PrivateMedia from '../../../../components/PrivateMedia';
import { Camera, Trash2, Loader2 } from 'lucide-react';
import { Label } from '../../../../components/ui/label';
import { cn } from '../../../../lib/utils';
import { storageService } from '../../../../services/storage/storageService';
import { useAuth } from '../../../../components/AuthProvider';
import { runStorageDiagnostic, storageDiagnosticAvailable } from '../../../../services/storage/storageDiagnostic';

interface PhotoUploadSectionProps {
  label: string;
  attachments: string[];
  onChangeAttachments: (newAttachments: string[]) => void;
  accentColor?: 'yellow' | 'emerald';
  type?: 'before' | 'after';
  orderId?: string;
  onUploadingChange?: (uploading: boolean) => void;
}

export const PhotoUploadSection: React.FC<PhotoUploadSectionProps> = ({
  label,
  attachments,
  onChangeAttachments,
  accentColor = 'yellow',
  type = 'before',
  orderId,
  onUploadingChange
}) => {
  const { user } = useAuth();
  const [isDragging, setIsDragging] = useState(false);
  const uploadLock = useRef(false);
  const [isUploading, setIsUploading] = useState(false);
  const [diagnosticRunning, setDiagnosticRunning] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState('');

  const testStorage = async () => {
    setDiagnosticRunning(true);
    setDiagnosticResult('');
    try {
      setDiagnosticResult(await runStorageDiagnostic());
    } catch (error) {
      setDiagnosticResult(error instanceof Error ? error.message : 'Falha no diagnóstico.');
    } finally {
      setDiagnosticRunning(false);
    }
  };

  const processUploadedFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0 || uploadLock.current) return;

    if (!user?.uid) {
      alert('Faça login novamente para enviar anexos.');
      return;
    }

    uploadLock.current = true;
    setIsUploading(true);
    onUploadingChange?.(true);
    const folderPath = storageService.getServiceOrderPath(user.uid, orderId || 'draft', type);

    const newUrls: string[] = [];
    const errors: string[] = [];
    try {
      for (const file of fileArray) {
        try {
          if (file.type.startsWith('image/')) {
            const downloadUrl = await storageService.prepareAndUploadImage(file, folderPath, 1200, 1200);
            newUrls.push(downloadUrl);
          } else if (['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type)) {
            const downloadUrl = await storageService.uploadServiceOrderVideo(file, folderPath);
            newUrls.push(downloadUrl);
          } else {
            throw new Error('Formato não permitido. Use imagens ou vídeos MP4, MOV e WEBM.');
          }
        } catch (err: any) {
          console.error('Falha ao enviar anexo da Ordem de Serviço:', err);
          errors.push(`${file.name}: ${err.message || 'falha no envio'}`);
        }
      }

      if (newUrls.length > 0) {
        onChangeAttachments([...attachments, ...newUrls]);
      }
      if (errors.length > 0) {
        alert(`Não foi possível enviar todos os arquivos:\n${errors.join('\n')}`);
      }
    } finally {
      uploadLock.current = false;
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.currentTarget.files || []);
    e.currentTarget.value = '';
    await processUploadedFiles(files);
  };

  const removeAttachment = (index: number) => {
    onChangeAttachments(attachments.filter((_, i) => i !== index));
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processUploadedFiles(e.dataTransfer.files);
    }
  };

  const isEmerald = accentColor === 'emerald';

  return (
    <div className="space-y-4">
      <Label className={cn("text-[10px] font-black uppercase tracking-widest pl-1 italic flex items-center justify-between", isEmerald ? "text-emerald-400" : "text-slate-300")}>
        <span>{label}</span>
        {isUploading && (
          <span className="flex items-center gap-1.5 text-amber-400 text-[9px] normal-case not-italic animate-pulse">
            <Loader2 className="w-3 h-3 animate-spin" /> Enviando anexo...
          </span>
        )}
      </Label>
      {type === 'before' && user?.uid && storageDiagnosticAvailable() && (
        <div className="rounded-xl border border-slate-700 p-3 text-xs text-slate-200">
          <button type="button" disabled={diagnosticRunning || isUploading} onClick={testStorage}
            className="rounded-lg bg-slate-700 px-3 py-2 font-semibold text-white disabled:opacity-50">
            {diagnosticRunning ? 'Testando Supabase...' : 'Testar armazenamento Supabase'}
          </button>
          <p className="mt-2 text-slate-400">Teste isolado com uma imagem gerada automaticamente. Não altera a OS.</p>
          {diagnosticResult && <p role="status" className="mt-2 whitespace-pre-wrap break-words">{diagnosticResult}</p>}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={cn(
            "relative border-4 border-dashed rounded-3xl p-8 flex flex-col items-center justify-center group transition-all cursor-pointer",
            isDragging
              ? isEmerald
                ? "border-emerald-500 bg-emerald-500/10 scale-[1.02] shadow-xl"
                : "border-[#EAB308] bg-[#EAB308]/10 scale-[1.02] shadow-xl"
              : isEmerald
                ? "border-slate-800 bg-[#0B0F19] hover:border-emerald-500/50"
                : "border-slate-800 bg-[#0B0F19] hover:border-[#EAB308]/50",
            isUploading && "opacity-60 pointer-events-none"
          )}
        >
          {isUploading ? (
            <Loader2 className="w-10 h-10 mb-4 animate-spin text-[#EAB308]" />
          ) : (
            <Camera className={cn(
              "w-10 h-10 mb-4 transition-all duration-300",
              isDragging
                ? isEmerald ? "text-emerald-400 scale-110" : "text-[#EAB308] scale-110"
                : isEmerald
                  ? "text-slate-600 group-hover:text-emerald-400 group-hover:scale-110"
                  : "text-slate-600 group-hover:text-[#EAB308] group-hover:scale-110"
            )} />
          )}
          <span className={cn(
            "text-[10px] font-black uppercase tracking-widest transition-all duration-300",
            isDragging
              ? isEmerald ? "text-emerald-400 font-black" : "text-[#EAB308] font-black"
              : isEmerald
                ? "text-slate-400 group-hover:text-emerald-400"
                : "text-slate-400 group-hover:text-[#EAB308]"
          )}>
            {isUploading ? "Enviando Imagem..." : "Arraste ou Clique"}
          </span>
          <input
            type="file"
            accept="image/*,video/mp4,video/quicktime,video/webm"
            multiple
            disabled={isUploading}
            onChange={handleFileUpload}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {attachments.map((file, idx) => (
            <div key={idx} className="relative group aspect-square rounded-2xl overflow-hidden border border-slate-800 shadow-sm bg-slate-900">
              <PrivateMedia src={file} className="w-full h-full object-cover" alt={`Evidência ${idx + 1}`} />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => removeAttachment(idx)}
                className="absolute inset-0 bg-rose-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 className="w-5 h-5 scale-75 group-hover:scale-100 transition-transform" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
