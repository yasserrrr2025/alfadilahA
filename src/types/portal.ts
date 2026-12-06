export type EvidenceType =
  | 'وثيقة رسمية'
  | 'تقرير تحليلي'
  | 'محضر اجتماع'
  | 'معرض صور'
  | 'مبادرة نوعية'
  | 'شهادة اعتماد';

export type PublishStatus = 'منشور' | 'مسودة';

export type EvaluationTier = 'التميز' | 'التقدم' | 'الانطلاق' | 'التهيئة';

export interface Teacher {
  id: string;
  name: string;
  civilId: string;
  specialty: string;
  createdAt: string;
}

export interface EvidenceItem {
  id: string;
  indicatorId: string;
  title: string;
  summary: string;
  type: EvidenceType;
  programName: string;
  teacherId?: string;
  teacherName: string;
  teacherCivilId?: string;
  executingEntity: string;
  executionDate: string;
  publishStatus: PublishStatus;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'XLSX' | 'PPTX' | 'IMG';
  fileSize: string;
  externalUrl?: string;
  driveFileId?: string;
  highlights: string[];
  metricsSnapshot?: { label: string; value: string }[];
}

export interface ImprovementNote {
  gapDescription: string;
  requiredEvidences: string;
  committeeNotes: string;
  improvementPlan: string;
  nextFollowUpDate: string;
  responsibleLead: string;
}

export interface Indicator {
  id: string;
  code: string;
  standardId: string;
  domainId: string;
  officialText: string;
  criteriaDescription: string;
  targetScore: number;
  achievedScore: number;
  lastUpdated: string;
  improvementNote: ImprovementNote;
}

export interface Standard {
  id: string;
  code: string;
  domainId: string;
  name: string;
  description: string;
}

export interface Domain {
  id: string;
  code: string;
  orderLabel: string;
  name: string;
  shortName: string;
  description: string;
  externalScore: number;
  tier: EvaluationTier;
}

export interface Initiative {
  id: string;
  title: string;
  subtitle: string;
  domainId: string;
  description: string;
  objectives: string[];
  measurableImpact: string;
  impactMetricValue: string;
  impactMetricLabel: string;
  targetAudience: string;
  executingEntity: string;
  academicYear: string;
  imageUrl?: string;
  published: boolean;
}

export interface AcademicBenchmarkMetric {
  subject: string;
  schoolScore: number;
  sectorAverage: number;
  nationalAverage: number;
  yearOverYearDelta: string;
}

export interface SchoolProfile {
  schoolName: string;
  stageLabel: string;
  educationDepartment: string;
  sector: string;
  academicYear: string;
  principalName: string;
  principalMessage: string;
  excellenceCoordinator: string;
  studentsCount: number;
  classroomsCount: number;
  overallTier: EvaluationTier;
  overallExternalScore: number;
  contactEmail: string;
  location: string;
  evaluationCycle: string;
}

export interface CloudSyncConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  driveFolderId: string;
  driveFolderName: string;
  lastSyncedAt: string;
}

export interface PortalState {
  profile: SchoolProfile;
  domains: Domain[];
  standards: Standard[];
  indicators: Indicator[];
  teachers: Teacher[];
  evidences: EvidenceItem[];
  initiatives: Initiative[];
  benchmarks: AcademicBenchmarkMetric[];
  cloudConfig: CloudSyncConfig;
}

export type PortalRoute =
  | { view: 'home' }
  | { view: 'domains'; domainId?: string }
  | { view: 'indicator'; indicatorId: string }
  | { view: 'evidence' }
  | { view: 'initiatives'; initiativeId?: string }
  | { view: 'reports' }
  | { view: 'teacher' }
  | { view: 'teacher-portfolio'; teacherId: string }
  | { view: 'admin' };
