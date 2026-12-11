export type EvidenceType =
  | 'وثيقة رسمية'
  | 'تقرير تحليلي'
  | 'محضر اجتماع'
  | 'معرض صور'
  | 'مبادرة نوعية'
  | 'شهادة اعتماد';

export type PublishStatus = 'منشور' | 'مسودة';

export type EvidenceTargetKind = 'indicator' | 'initiative';

export type ReviewStatus = 'قيد المراجعة' | 'معتمد' | 'يحتاج تحسين';

export type InitiativeProposalStatus = 'قيد المراجعة' | 'معتمد' | 'مرفوض';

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
  targetKind?: EvidenceTargetKind;
  indicatorId: string;
  initiativeId?: string;
  improvementPlanItemId?: string;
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
  reviewStatus?: ReviewStatus;
  reviewNote?: string;
  reviewedAt?: string;
  revisionCount?: number;
  revisedAt?: string;
  teacherRevisionNote?: string;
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
  assignedTeacherIds?: string[];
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
  proposedByTeacherName?: string;
  assignedTeacherIds?: string[];
}

export interface InitiativeProposal {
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
  teacherId?: string;
  teacherName: string;
  teacherCivilId?: string;
  submittedAt: string;
  status: InitiativeProposalStatus;
  principalNote?: string;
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
  ministryCode?: string;
  logoDataUrl?: string;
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
  accountEmail?: string;
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  driveFolderId: string;
  driveFolderName: string;
  driveBridgeReady?: boolean;
  driveOwnerEmail?: string;
  lastSyncedAt: string;
}

export type ImprovementPlanStatus = 'لم يبدأ' | 'قيد التنفيذ' | 'مكتمل';

export interface ImprovementPlanItem {
  id: string;
  indicatorId: string;
  domainId: string;
  goal: string;
  actionStep: string;
  responsible: string;
  responsibleTeacherIds?: string[];
  targetDate: string;
  status: ImprovementPlanStatus;
  createdAt: string;
}

export interface MeetingMinuteRecord {
  id: string;
  meetingNumber: string;
  title: string;
  date: string;
  timeAndPlace: string;
  chairperson: string;
  secretary: string;
  attendeeTeacherIds: string[];
  attendeeNames: string[];
  agendaItems: string[];
  recommendations: string[];
  createdAt: string;
}

export interface ReadinessState {
  visitDate?: string;
  schoolStatus?: 'مستقلة' | 'مشترك أساس' | 'ملحقة 1' | 'ملحقة 2';
  checkedItems?: Record<string, boolean>;
  selfEvalScores?: Record<string, 1 | 2 | 3 | 4>;
  improvementPlan?: ImprovementPlanItem[];
  meetingMinutes?: MeetingMinuteRecord[];
  classroomObservationAssigneeIds?: string[];
  environmentInspectionAssigneeIds?: string[];
}

export interface PortalState {
  profile: SchoolProfile;
  adminPin?: string;
  readiness?: ReadinessState;
  domains: Domain[];
  standards: Standard[];
  indicators: Indicator[];
  teachers: Teacher[];
  evidences: EvidenceItem[];
  initiatives: Initiative[];
  initiativeProposals: InitiativeProposal[];
  benchmarks: AcademicBenchmarkMetric[];
  cloudConfig: CloudSyncConfig;
  cloudConfigsByEmail?: Record<string, CloudSyncConfig>;
}

export type PortalRoute =
  | { view: 'home' }
  | { view: 'domains'; domainId?: string }
  | { view: 'indicator'; indicatorId: string }
  | { view: 'evidence' }
  | { view: 'initiatives'; initiativeId?: string }
  | { view: 'reports' }
  | { view: 'teacher'; preselectInitiativeId?: string }
  | { view: 'teacher-portfolio'; teacherId: string }
  | { view: 'create-school' }
  | { view: 'reviewer' }
  | { view: 'admin' };
