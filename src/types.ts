export type Language = 'th' | 'en';
export type ThemeMode = 'light' | 'dark';
export type ThemeTone = 'sage' | 'forest' | 'mint' | 'moss';
export type TargetGrade = 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D';
export type TaskCategory = 'assignment' | 'exam' | 'project' | 'lab' | 'reading';

export interface TimelineEntry {
  id: string;
  week: number;
  topic: string;
  details: string;
  deadlineLabel: string;
  isExam: boolean;
  dueDate: string;
}

export interface CourseTask {
  id: string;
  title: string;
  category: TaskCategory;
  dueLabel: string;
  weightPercent: number;
  completed: boolean;
}

export interface GradeItem {
  id: string;
  label: string;
  weight: number;
  currentScore: number;
  maxScore: number;
  locked?: boolean;
}

export type FlashcardConfidence = 'again' | 'hard' | 'good' | 'easy';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  topic: string;
  mastered: boolean;
  confidence?: FlashcardConfidence;
  intervalDays?: number;
  easeFactor?: number;
  reps?: number;
  nextReviewAt?: string;
  lastReviewedAt?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface ConceptNode {
  id: string;
  parentId: string;
  label: string;
  summary: string;
  keyPoints: string[];
  level: number;
}

export interface SourceDoc {
  id: string;
  name: string;
  type: 'syllabus' | 'slide' | 'image';
  addedAt: string;
}

export interface Course {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  instructor: string;
  semester: string;
  credits: number;
  themeTone: ThemeTone;
  hasSyllabus: boolean;
  targetGrade: TargetGrade;
  timeline: TimelineEntry[];
  tasks: CourseTask[];
  gradeItems: GradeItem[];
  flashcards: Flashcard[];
  quizzes: QuizQuestion[];
  conceptNodes: ConceptNode[];
  sources: SourceDoc[];
  isSample?: boolean;
  updatedLabel?: string;
}

export type WorkspaceTab =
  | 'overview'
  | 'timeline'
  | 'checklist'
  | 'grades'
  | 'practice'
  | 'canvas';
