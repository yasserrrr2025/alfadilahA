import * as XLSX from 'xlsx';
import { EvidenceItem, Teacher } from '../types/portal';

export interface ParsedTeacherRow {
  rowNumber: number;
  name: string;
  civilId: string;
  specialty: string;
  status: 'valid' | 'duplicate' | 'invalid';
  reason?: string;
}

export interface SmartParseResult {
  rows: ParsedTeacherRow[];
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  detectedColumns: {
    nameColIndex: number;
    civilIdColIndex: number;
    specialtyColIndex: number;
  };
}

/**
 * Converts Arabic-Indic (٠-٩) and Persian (۰-۹) digits to standard Western digits (0-9)
 */
export function normalizeDigits(input: string): string {
  return String(input ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function cleanCivilId(input: string): string {
  return normalizeDigits(input).replace(/[^\d]/g, '').trim();
}

export function cleanArabicText(input: string): string {
  return String(input ?? '')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidSaudiCivilId(civilId: string): boolean {
  return /^[12]\d{9}$/.test(civilId) || /^\d{10}$/.test(civilId);
}

const NAME_HEADER_PATTERNS = ['اسم', 'معلم', 'موظف', 'الاسم', 'name', 'teacher', 'employee'];
const ID_HEADER_PATTERNS = ['سجل', 'هوية', 'مدني', 'رقم الهوية', 'السجل', 'id', 'civil', 'national'];
const SPECIALTY_HEADER_PATTERNS = ['تخصص', 'مادة', 'القسم', 'الوظيفة', 'specialty', 'subject'];

function looksLikeHeaderRow(cells: string[]): boolean {
  const joined = cells.map((c) => cleanArabicText(c).toLowerCase()).join(' ');
  const hasNameKeyword = NAME_HEADER_PATTERNS.some((k) => joined.includes(k));
  const hasIdKeyword = ID_HEADER_PATTERNS.some((k) => joined.includes(k));
  return hasNameKeyword || hasIdKeyword;
}

/**
 * Intelligently analyzes a 2D array of spreadsheet/CSV rows to locate
 * Teacher Name, Civil ID (السجل المدني), and optional Specialty columns.
 */
export function smartParseTeacherMatrix(
  matrix: unknown[][],
  existingCivilIds: Set<string>
): SmartParseResult {
  const normalizedRows: string[][] = matrix
    .map((row) => (Array.isArray(row) ? row.map((cell) => cleanArabicText(String(cell ?? ''))) : []))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (normalizedRows.length === 0) {
    return {
      rows: [],
      validCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      detectedColumns: { nameColIndex: 0, civilIdColIndex: 1, specialtyColIndex: -1 },
    };
  }

  const maxCols = Math.max(...normalizedRows.map((r) => r.length));
  const firstRowIsHeader = looksLikeHeaderRow(normalizedRows[0]);
  const dataRows = firstRowIsHeader ? normalizedRows.slice(1) : normalizedRows;

  let nameColIndex = -1;
  let civilIdColIndex = -1;
  let specialtyColIndex = -1;

  // Step 1: Try matching header row keywords
  if (firstRowIsHeader) {
    normalizedRows[0].forEach((header, idx) => {
      const h = header.toLowerCase();
      if (civilIdColIndex === -1 && ID_HEADER_PATTERNS.some((k) => h.includes(k))) {
        civilIdColIndex = idx;
      } else if (nameColIndex === -1 && NAME_HEADER_PATTERNS.some((k) => h.includes(k))) {
        nameColIndex = idx;
      } else if (specialtyColIndex === -1 && SPECIALTY_HEADER_PATTERNS.some((k) => h.includes(k))) {
        specialtyColIndex = idx;
      }
    });
  }

  // Step 2: Content-based smart heuristics if headers were missing or ambiguous
  if (civilIdColIndex === -1 || nameColIndex === -1) {
    const idScores = new Array<number>(maxCols).fill(0);
    const nameScores = new Array<number>(maxCols).fill(0);

    dataRows.slice(0, 40).forEach((row) => {
      row.forEach((cell, idx) => {
        const digits = cleanCivilId(cell);
        if (digits.length === 10) {
          idScores[idx] += 3;
        } else if (digits.length >= 8 && digits.length <= 12 && digits.length === cell.replace(/\s/g, '').length) {
          idScores[idx] += 1;
        }
        const alphaOnly = cell.replace(/[\d\s\-_/.,]/g, '');
        if (alphaOnly.length >= 4) {
          nameScores[idx] += cell.includes(' ') ? 3 : 1;
        }
      });
    });

    if (civilIdColIndex === -1) {
      let bestIdCol = 1;
      let bestScore = -1;
      idScores.forEach((score, idx) => {
        if (score > bestScore && idx !== nameColIndex) {
          bestScore = score;
          bestIdCol = idx;
        }
      });
      civilIdColIndex = bestScore > 0 ? bestIdCol : maxCols > 1 ? 1 : 0;
    }

    if (nameColIndex === -1) {
      let bestNameCol = 0;
      let bestScore = -1;
      nameScores.forEach((score, idx) => {
        if (score > bestScore && idx !== civilIdColIndex) {
          bestScore = score;
          bestNameCol = idx;
        }
      });
      nameColIndex = bestScore > 0 ? bestNameCol : civilIdColIndex === 0 ? 1 : 0;
    }
  }

  const seenInFile = new Set<string>();
  const parsed: ParsedTeacherRow[] = [];

  dataRows.forEach((row, idx) => {
    const rowNumber = firstRowIsHeader ? idx + 2 : idx + 1;

    // Handle single-column "Name | CivilID" or "Name - CivilID" pasted lines cleanly
    let rawName = row[nameColIndex] || '';
    let rawId = row[civilIdColIndex] || '';
    const rawSpecialty = specialtyColIndex >= 0 ? row[specialtyColIndex] || '' : '';

    if (row.length === 1 && row[0].includes('|')) {
      const [partA, partB, partC] = row[0].split('|').map((p) => cleanArabicText(p));
      const aDigits = cleanCivilId(partA || '');
      if (aDigits.length === 10) {
        rawId = partA || '';
        rawName = partB || '';
      } else {
        rawName = partA || '';
        rawId = partB || '';
      }
      if (partC && !rawSpecialty) {
        // optional specialty
      }
    }

    // Fallback scan inside row if civilId cell doesn't look like an ID
    let civilId = cleanCivilId(rawId);
    if (!isValidSaudiCivilId(civilId)) {
      const altIdCell = row.find((c) => isValidSaudiCivilId(cleanCivilId(c)));
      if (altIdCell) {
        civilId = cleanCivilId(altIdCell);
        if (altIdCell === rawName) {
          rawName = row.find((c) => c !== altIdCell && c.replace(/[\d\s]/g, '').length >= 3) || '';
        }
      }
    }

    const name = cleanArabicText(rawName);
    const specialty = cleanArabicText(rawSpecialty) || 'تعليم عام';

    if (!name && !civilId) return;

    if (!name || name.length < 3) {
      parsed.push({
        rowNumber,
        name: name || '—',
        civilId: civilId || '—',
        specialty,
        status: 'invalid',
        reason: 'اسم المعلم ناقص أو غير واضح',
      });
      return;
    }

    if (!isValidSaudiCivilId(civilId)) {
      parsed.push({
        rowNumber,
        name,
        civilId: civilId || 'غير متوفر',
        specialty,
        status: 'invalid',
        reason: 'السجل المدني يجب أن يتكون من 10 أرقام',
      });
      return;
    }

    if (existingCivilIds.has(civilId)) {
      parsed.push({
        rowNumber,
        name,
        civilId,
        specialty,
        status: 'duplicate',
        reason: 'مسجل مسبقاً في قائمة المعلمين',
      });
      return;
    }

    if (seenInFile.has(civilId)) {
      parsed.push({
        rowNumber,
        name,
        civilId,
        specialty,
        status: 'duplicate',
        reason: 'مكرر داخل الملف نفسه',
      });
      return;
    }

    seenInFile.add(civilId);
    parsed.push({
      rowNumber,
      name,
      civilId,
      specialty,
      status: 'valid',
    });
  });

  return {
    rows: parsed,
    validCount: parsed.filter((r) => r.status === 'valid').length,
    duplicateCount: parsed.filter((r) => r.status === 'duplicate').length,
    invalidCount: parsed.filter((r) => r.status === 'invalid').length,
    detectedColumns: { nameColIndex, civilIdColIndex, specialtyColIndex },
  };
}

/**
 * Reads an uploaded Excel (.xlsx/.xls) or CSV/TXT file and runs smart teacher parsing
 */
export async function parseTeacherUploadFile(
  file: File,
  existingCivilIds: Set<string>
): Promise<SmartParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('لم يتم العثور على أي ورقة بيانات داخل الملف.');
  }
  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
  return smartParseTeacherMatrix(matrix, existingCivilIds);
}

/**
 * Downloads a clean Excel template (اسم المعلم | السجل المدني | التخصص)
 */
export function downloadTeachersTemplateXlsx(): void {
  const rows = [
    ['اسم المعلم', 'السجل المدني', 'التخصص'],
    ['أحمد بن محمد الغامدي', '1045238910', 'الرياضيات'],
    ['سالم بن عبدالله الحربي', '1067892341', 'اللغة العربية'],
    ['فهد بن سعد الزهراني', '1089123456', 'الفيزياء'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'المعلمون');
  XLSX.writeFile(wb, 'نموذج_معلمي_ثانوية_الفضيلة_الأولى.xlsx');
}

/**
 * Exports a comprehensive Teachers Achievement Report to Excel (.xlsx)
 */
export function exportTeachersReportXlsx(
  teachers: Teacher[],
  evidences: EvidenceItem[],
  indicatorCodeMap: Map<string, string>,
  initiativeTitleMap?: Map<string, string>
): void {
  const isInit = (e: EvidenceItem) =>
    e.targetKind === 'initiative' || (!e.indicatorId && Boolean(e.initiativeId));

  const summaryRows = [
    [
      'اسم المعلم',
      'السجل المدني',
      'التخصص',
      'إجمالي الشواهد',
      'شواهد المؤشرات',
      'شواهد المبادرات',
      'الشواهد المعتمدة',
      'عدد المؤشرات المغطاة',
      'حالة المشاركة',
      'تاريخ آخر رفع',
    ],
    ...teachers.map((teacher) => {
      const tEvidences = evidences.filter(
        (e) => e.teacherId === teacher.id || e.teacherCivilId === teacher.civilId
      );
      const indEvs = tEvidences.filter((e) => !isInit(e));
      const initEvs = tEvidences.filter((e) => isInit(e));
      const approvedCount = tEvidences.filter((e) => e.reviewStatus === 'معتمد').length;
      const uniqueIndicators = new Set(indEvs.map((e) => e.indicatorId).filter(Boolean)).size;
      const status =
        tEvidences.length >= 5 || (approvedCount >= 2 && initEvs.length >= 1)
          ? 'سفير التميز'
          : tEvidences.length >= 3
            ? 'مشارك متميز'
            : tEvidences.length >= 1
              ? 'نشط'
              : 'لم يرفع شواهد بعد';
      const lastDate = tEvidences[0]?.executionDate || '—';
      return [
        teacher.name,
        teacher.civilId,
        teacher.specialty || 'تعليم عام',
        tEvidences.length,
        indEvs.length,
        initEvs.length,
        approvedCount,
        uniqueIndicators,
        status,
        lastDate,
      ];
    }),
  ];

  const evidenceRows = [
    [
      'اسم المعلم',
      'السجل المدني',
      'مسار الشاهد',
      'المؤشر / المبادرة',
      'عنوان الشاهد',
      'نوع الشاهد',
      'حالة الاعتماد',
      'ملاحظة المدير',
      'تاريخ التنفيذ',
      'الملف / الرابط',
    ],
    ...evidences.map((ev) => {
      const initFlag = isInit(ev);
      const targetLabel = initFlag
        ? (ev.initiativeId && initiativeTitleMap?.get(ev.initiativeId)) || ev.programName || 'مبادرة'
        : indicatorCodeMap.get(ev.indicatorId) || ev.indicatorId;
      return [
        ev.teacherName,
        ev.teacherCivilId || '—',
        initFlag ? 'مبادرة مدرسية' : 'مؤشر تقويم',
        targetLabel,
        ev.title,
        ev.type,
        ev.reviewStatus || 'قيد المراجعة',
        ev.reviewNote || '—',
        ev.executionDate,
        ev.externalUrl || ev.fileName,
      ];
    }),
  ];

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 28 },
    { wch: 16 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 16 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'تقرير المعلمين');

  const wsEv = XLSX.utils.aoa_to_sheet(evidenceRows);
  wsEv['!cols'] = [
    { wch: 26 },
    { wch: 16 },
    { wch: 15 },
    { wch: 24 },
    { wch: 34 },
    { wch: 15 },
    { wch: 15 },
    { wch: 28 },
    { wch: 14 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsEv, 'سجل الشواهد');

  XLSX.writeFile(wb, 'تقرير_المعلمين_ثانوية_الفضيلة_الأولى_1447.xlsx');
}
