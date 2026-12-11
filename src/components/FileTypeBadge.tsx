import React from 'react';
import { FileImage, FileSpreadsheet, FileText, Presentation } from 'lucide-react';
import { EvidenceItem } from '../types/portal';

interface FileTypeBadgeProps {
  fileType: EvidenceItem['fileType'];
  fileSize?: string;
}

export const FileTypeBadge: React.FC<FileTypeBadgeProps> = ({ fileType, fileSize }) => {
  const config = (() => {
    switch (fileType) {
      case 'PDF':
        return {
          icon: FileText,
          cls: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
        };
      case 'IMG':
        return {
          icon: FileImage,
          cls: 'bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF] border-[#0D9488]/25',
        };
      case 'XLSX':
        return {
          icon: FileSpreadsheet,
          cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
        };
      case 'PPTX':
        return {
          icon: Presentation,
          cls: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
        };
      default:
        return {
          icon: FileText,
          cls: 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#38BDF8] border-[#1D4ED8]/25',
        };
    }
  })();

  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-mono text-[10px] font-bold ${config.cls}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{fileType}</span>
      {fileSize && <span className="opacity-75 font-normal">· {fileSize}</span>}
    </span>
  );
};
