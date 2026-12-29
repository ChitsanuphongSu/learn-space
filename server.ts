import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createRateLimiter } from './src/lib/rateLimiter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/plain',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 18 * 1024 * 1024, // 18 MB per file
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`UNSUPPORTED_TYPE:${file.mimetype}`));
    }
  },
});

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function extractUpstreamMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.error?.message) return String(parsed.error.message);
      if (parsed?.message) return String(parsed.message);
    } catch {
      // Not valid JSON
    }
  }
  return trimmed;
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

type InteractionInputBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string };

async function runStructuredInteraction(
  ai: GoogleGenAI,
  input: InteractionInputBlock[],
  systemInstruction: string,
  schema: Record<string, unknown>,
  maxAttempts = 3
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Empty response from Gemini model.');
      }
      return text;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isRetryableGeminiError(err)) {
        const delayMs = 900 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function formatUploadError(err: Error, language: 'th' | 'en'): string {
  if (err.message.startsWith('UNSUPPORTED_TYPE:')) {
    const mime = err.message.replace('UNSUPPORTED_TYPE:', '');
    return language === 'th'
      ? `ไม่รองรับไฟล์ชนิด ${mime} กรุณาอัปโหลด PDF, PNG, JPG, WEBP หรือ TXT`
      : `Unsupported file type (${mime}). Please upload PDF, PNG, JPG, WEBP, or TXT files.`;
  }
  if (err.message.includes('File too large')) {
    return language === 'th'
      ? 'ขนาดไฟล์เกิน 18 MB กรุณาลดขนาดไฟล์แล้วลองใหม่อีกครั้ง'
      : 'File exceeds the 18 MB size limit.';
  }
  return err.message;
}

function normalizeErrorResponse(
  err: unknown,
  language: 'th' | 'en' = 'en'
): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const cleanMsg = extractUpstreamMessage(raw);

  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message:
        language === 'th'
          ? 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ กรุณาตรวจสอบที่ Settings > Secrets'
          : 'Server Gemini API key is not configured. Please check Settings > Secrets.',
      code: 'MISSING_API_KEY',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        language === 'th'
          ? 'การยืนยันตัวตน Gemini API ไม่สำเร็จ กรุณาตรวจสอบ API Key ใน Settings > Secrets'
          : 'Gemini API authentication failed. Please check your API key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message:
        language === 'th'
          ? 'ขณะนี้โมเดล AI มีผู้ใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วกดลองใหม่อีกครั้ง'
          : 'The AI model is experiencing temporary high demand. Please wait a few seconds and try again.',
      code: 'MODEL_OVERLOADED',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        language === 'th'
          ? 'ใช้งานเกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
          : 'Gemini API rate limit reached. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
    };
  }
  return {
    status: 500,
    message:
      cleanMsg && cleanMsg.length < 240
        ? cleanMsg
        : language === 'th'
        ? 'ไม่สามารถวิเคราะห์เอกสารได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
        : 'Failed to analyze document with Gemini. Please try again.',
    code: 'ANALYSIS_FAILED',
  };
}

function makeId(prefix: string, index: number): string {
  return `${prefix}-${Date.now().toString(36)}-${index}`;
}

function resolveRequestLanguage(req: Request): 'th' | 'en' {
  const candidates = [req.body?.language, req.query?.lang, req.headers['x-language']];
  for (const val of candidates) {
    if (val === 'th') return 'th';
    if (val === 'en') return 'en';
  }
  return 'en';
}

const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 10,
});

function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function aiRateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const decision = aiRateLimiter.check(extractClientIp(req));
  res.setHeader('RateLimit-Limit', String(decision.limit));
  res.setHeader('RateLimit-Remaining', String(decision.remaining));
  res.setHeader('RateLimit-Reset', String(decision.resetEpochSec));

  if (!decision.allowed) {
    res.setHeader('Retry-After', String(decision.retryAfterSec));
    const language = resolveRequestLanguage(req);
    const message =
      language === 'th'
        ? `ส่งคำขอวิเคราะห์ AI ถี่เกินไป กรุณารอ ${decision.retryAfterSec} วินาทีแล้วลองใหม่อีกครั้ง`
        : `Too many AI requests in a short time. Please wait ${decision.retryAfterSec}s and try again.`;
    return res.status(429).json({
      error: message,
      code: 'RATE_LIMITED',
    });
  }
  return next();
}

function fileToInputBlock(file: Express.Multer.File, label: string): InteractionInputBlock {
  if (file.mimetype === 'text/plain') {
    return {
      type: 'text',
      text: `${label} (${file.originalname}):\n${file.buffer.toString('utf-8').slice(0, 40000)}`,
    };
  }
  const normalizedMime = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
  if (normalizedMime.startsWith('image/')) {
    return {
      type: 'image',
      mime_type: normalizedMime,
      data: file.buffer.toString('base64'),
    };
  }
  return {
    type: 'document',
    mime_type: normalizedMime,
    data: file.buffer.toString('base64'),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  // --- POST /api/analyze-syllabus ---
  app.post('/api/analyze-syllabus', aiRateLimitMiddleware, (req: Request, res: Response) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        const language = resolveRequestLanguage(req);
        return res.status(400).json({
          error: formatUploadError(uploadErr, language),
          code: 'UPLOAD_ERROR',
        });
      }

      try {
        const file = req.file;
        const syllabusText = typeof req.body?.syllabusText === 'string' ? req.body.syllabusText.trim() : '';
        const language = resolveRequestLanguage(req);
        const courseTitleHint = clampString(req.body?.courseTitle, 160);
        const courseCodeHint = clampString(req.body?.courseCode, 32);

        if (!file && !syllabusText) {
          return res.status(400).json({
            error: language === 'th'
              ? 'กรุณาอัปโหลดไฟล์ PDF มคอ./Syllabus หรือวางข้อความรายละเอียดวิชา'
              : 'Please upload a Syllabus PDF/image or paste syllabus text.',
            code: 'NO_INPUT',
          });
        }

        const ai = createGeminiClient();
        const input: InteractionInputBlock[] = [];

        if (file) {
          input.push(fileToInputBlock(file, 'Uploaded syllabus file'));
        }
        if (syllabusText) {
          input.push({ type: 'text', text: `Additional Syllabus Text:\n${syllabusText.slice(0, 45000)}` });
        }

        const langInstruction = language === 'th'
          ? 'Output labels, topics, and tasks in natural, concise Thai (preserve standard English course codes or technical terms where helpful).'
          : 'Output labels, topics, and tasks in clear, concise English.';

        const systemInstruction = [
          'You are a fast, accurate academic syllabus parser for university students (Thai TQF/มคอ. 3 and international syllabuses).',
          'Return valid JSON matching the exact schema.',
          langInstruction,
          'Ensure grading item weights are realistic numbers summing close to 100.',
          'Extract up to 15 concise weekly timeline items, up to 12 concrete checklist tasks, and all grading breakdown components.',
        ].join(' ');

        input.push({
          type: 'text',
          text: [
            'Extract the structured course workspace from the attached syllabus.',
            courseCodeHint ? `Hint course code: ${courseCodeHint}` : '',
            courseTitleHint ? `Hint course title: ${courseTitleHint}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        });

        const schema = {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'Course code e.g. CS301 or 2110327' },
            title: { type: 'string', description: 'Full course title' },
            instructor: { type: 'string', description: 'Instructor name or department' },
            semester: { type: 'string', description: 'Academic term e.g. 1/2026 or Fall 2026' },
            credits: { type: 'number', description: 'Credit units (typically 1-6)' },
            timeline: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  week: { type: 'integer' },
                  topic: { type: 'string' },
                  details: { type: 'string' },
                  deadlineLabel: { type: 'string', description: 'Empty string if no deadline that week' },
                  isExam: { type: 'boolean' },
                  dueDate: { type: 'string', description: 'Short date or week label' },
                },
                required: ['week', 'topic', 'details', 'deadlineLabel', 'isExam', 'dueDate'],
              },
            },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: { type: 'string', description: 'One of: assignment, exam, project, lab, reading' },
                  dueLabel: { type: 'string' },
                  weightPercent: { type: 'number' },
                },
                required: ['title', 'category', 'dueLabel', 'weightPercent'],
              },
            },
            gradeItems: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  weight: { type: 'number' },
                  maxScore: { type: 'number' },
                },
                required: ['label', 'weight', 'maxScore'],
              },
            },
          },
          required: ['code', 'title', 'instructor', 'semester', 'credits', 'timeline', 'tasks', 'gradeItems'],
        };

        const rawText = await runStructuredInteraction(ai, input, systemInstruction, schema);
        const parsed = JSON.parse(rawText);

        const validCategories = new Set(['assignment', 'exam', 'project', 'lab', 'reading']);

        const timeline = (Array.isArray(parsed.timeline) ? parsed.timeline : [])
          .slice(0, 40)
          .map((item: Record<string, unknown>, idx: number) => ({
            id: makeId('wk', idx),
            week: clampNumber(item.week, 1, 30, idx + 1),
            topic: clampString(item.topic, 140, `Week ${idx + 1}`),
            details: clampString(item.details, 280),
            deadlineLabel: clampString(item.deadlineLabel, 100),
            isExam: Boolean(item.isExam),
            dueDate: clampString(item.dueDate, 48),
          }));

        const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : [])
          .slice(0, 100)
          .map((t: Record<string, unknown>, idx: number) => {
            const cat = clampString(t.category, 24).toLowerCase();
            return {
              id: makeId('task', idx),
              title: clampString(t.title, 160, `Task ${idx + 1}`),
              category: validCategories.has(cat) ? cat : 'assignment',
              dueLabel: clampString(t.dueLabel, 64, 'TBD'),
              weightPercent: clampNumber(t.weightPercent, 0, 100, 0),
              completed: false,
            };
          });

        const gradeItems = (Array.isArray(parsed.gradeItems) ? parsed.gradeItems : [])
          .slice(0, 25)
          .map((g: Record<string, unknown>, idx: number) => ({
            id: makeId('grade', idx),
            label: clampString(g.label, 80, `Component ${idx + 1}`),
            weight: clampNumber(g.weight, 1, 100, 20),
            currentScore: 75,
            maxScore: clampNumber(g.maxScore, 1, 1000, 100),
            locked: false,
          }));

        return res.json({
          code: clampString(parsed.code || courseCodeHint, 32, 'COURSE'),
          title: clampString(parsed.title || courseTitleHint, 160, 'Untitled Course'),
          instructor: clampString(parsed.instructor, 120),
          semester: clampString(parsed.semester, 64, '2026'),
          credits: clampNumber(parsed.credits, 0, 20, 3),
          timeline,
          tasks,
          gradeItems,
          sourceName: file?.originalname || (language === 'th' ? 'ข้อความ มคอ./Syllabus' : 'Pasted Syllabus'),
        });
      } catch (err) {
        const language = resolveRequestLanguage(req);
        const norm = normalizeErrorResponse(err, language);
        return res.status(norm.status).json({ error: norm.message, code: norm.code });
      }
    });
  });

  // --- POST /api/analyze-material ---
  app.post('/api/analyze-material', aiRateLimitMiddleware, (req: Request, res: Response) => {
    upload.array('files', 5)(req, res, async (uploadErr) => {
      if (uploadErr) {
        const language = resolveRequestLanguage(req);
        return res.status(400).json({
          error: formatUploadError(uploadErr, language),
          code: 'UPLOAD_ERROR',
        });
      }

      try {
        const files = (req.files as Express.Multer.File[]) || [];
        const materialText = typeof req.body?.materialText === 'string' ? req.body.materialText.trim() : '';
        const courseTitle = clampString(req.body?.courseTitle, 160, 'University Course');
        const language = resolveRequestLanguage(req);

        if (files.length === 0 && !materialText) {
          return res.status(400).json({
            error: language === 'th'
              ? 'กรุณาอัปโหลดไฟล์สไลด์ PDF รูปภาพเลกเชอร์ หรือวางโน้ตสรุป'
              : 'Please upload lecture slides (PDF), whiteboard photos, or paste study notes.',
            code: 'NO_INPUT',
          });
        }

        const ai = createGeminiClient();
        const input: InteractionInputBlock[] = [];

        for (const file of files) {
          input.push(fileToInputBlock(file, 'Uploaded study file'));
        }
        if (materialText) {
          input.push({ type: 'text', text: `Pasted study notes:\n${materialText.slice(0, 35000)}` });
        }

        const langInstruction = language === 'th'
          ? 'Write flashcards, quizzes, explanations, and concept map nodes in clear, natural Thai (keep concise English technical terms in parentheses only when helpful).'
          : 'Write flashcards, quizzes, explanations, and concept map nodes in clear, concise academic English.';

        const systemInstruction = [
          `You are an expert study-material designer creating interactive learning widgets for "${courseTitle}".`,
          'Return valid JSON matching the exact schema.',
          langInstruction,
          'Keep concept node labels crisp and short (under 50 characters) so they never wrap awkwardly.',
        ].join(' ');

        input.push({
          type: 'text',
          text: [
            'From the uploaded slides, study sheets, or whiteboard/projector photos, generate:',
            '1) flashcards: 6 to 10 crisp active-recall flashcards (front = focused question/term, back = concise accurate answer, topic = short subtopic).',
            '2) quizzes: 4 to 6 conceptual multiple-choice questions, each with EXACTLY 4 distinct options, 0-based correctIndex (0-3), and a concise explanation.',
            '3) conceptNodes: A clean hierarchical Concept Map with 1 root node (level 0, parentId ""), 3 primary branch nodes (level 1, parentId = root id), and 2 child nodes per branch (level 2, parentId = branch id). Keep each node label under 50 characters, summary concise, and include 2-3 bullet keyPoints.',
          ].join('\n'),
        });

        const schema = {
          type: 'object',
          properties: {
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                  topic: { type: 'string' },
                },
                required: ['front', 'back', 'topic'],
              },
            },
            quizzes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  topic: { type: 'string' },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'topic'],
              },
            },
            conceptNodes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  parentId: { type: 'string', description: 'Empty string for root node' },
                  label: { type: 'string', description: 'Short title under 50 characters' },
                  summary: { type: 'string' },
                  keyPoints: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  level: { type: 'integer', description: '0 for root, 1 for branch, 2 for leaf' },
                },
                required: ['id', 'parentId', 'label', 'summary', 'keyPoints', 'level'],
              },
            },
          },
          required: ['flashcards', 'quizzes', 'conceptNodes'],
        };

        const rawText = await runStructuredInteraction(ai, input, systemInstruction, schema);
        const parsed = JSON.parse(rawText);

        const flashcards = (Array.isArray(parsed.flashcards) ? parsed.flashcards : [])
          .slice(0, 30)
          .map((fc: Record<string, unknown>, idx: number) => ({
            id: makeId('fc', idx),
            front: clampString(fc.front, 240, 'Concept'),
            back: clampString(fc.back, 480, ''),
            topic: clampString(fc.topic, 80, 'Core Concept'),
            mastered: false,
          }));

        const quizzes = (Array.isArray(parsed.quizzes) ? parsed.quizzes : [])
          .slice(0, 20)
          .map((q: Record<string, unknown>, idx: number) => {
            const rawOpts = Array.isArray(q.options) ? q.options : [];
            const options = [0, 1, 2, 3].map((i) => clampString(rawOpts[i], 200, `Option ${i + 1}`));
            return {
              id: makeId('qz', idx),
              question: clampString(q.question, 320, 'Question'),
              options,
              correctIndex: clampNumber(q.correctIndex, 0, 3, 0),
              explanation: clampString(q.explanation, 420, ''),
              topic: clampString(q.topic, 80, 'Review'),
            };
          });

        const batchPrefix = `cn-${Date.now().toString(36)}`;
        const rawNodes = (Array.isArray(parsed.conceptNodes) ? parsed.conceptNodes : []).slice(0, 30);
        const idMap = new Map<string, string>();
        rawNodes.forEach((n: Record<string, unknown>, idx: number) => {
          const origId = clampString(n.id, 64, `node-${idx}`);
          idMap.set(origId, `${batchPrefix}-${idx}`);
        });

        const conceptNodes = rawNodes.map((n: Record<string, unknown>, idx: number) => {
          const origId = clampString(n.id, 64, `node-${idx}`);
          const origParent = clampString(n.parentId, 64, '');
          const mappedParent = origParent && idMap.has(origParent) ? idMap.get(origParent)! : '';
          const rawPoints = Array.isArray(n.keyPoints) ? n.keyPoints : [];
          return {
            id: idMap.get(origId) || `${batchPrefix}-${idx}`,
            parentId: mappedParent,
            label: clampString(n.label, 80, `Concept ${idx + 1}`),
            summary: clampString(n.summary, 320, ''),
            keyPoints: rawPoints.slice(0, 5).map((pt) => clampString(pt, 180)).filter(Boolean),
            level: clampNumber(n.level, 0, 2, mappedParent ? 1 : 0),
          };
        });

        const sourceNames = files.length > 0
          ? files.map((f) => ({
              name: clampString(f.originalname, 120),
              type: f.mimetype.startsWith('image/') ? 'image' : 'slide',
            }))
          : [{ name: language === 'th' ? 'โน้ตสรุปการเรียน' : 'Study Notes', type: 'slide' }];

        return res.json({
          flashcards,
          quizzes,
          conceptNodes,
          sourceNames,
        });
      } catch (err) {
        const language = resolveRequestLanguage(req);
        const norm = normalizeErrorResponse(err, language);
        return res.status(norm.status).json({ error: norm.message, code: norm.code });
      }
    });
  });

  // --- POST /api/generate-quiz ---
  app.post('/api/generate-quiz', aiRateLimitMiddleware, async (req: Request, res: Response) => {
    const language = resolveRequestLanguage(req);
    try {
      const courseTitle = clampString(req.body?.courseTitle, 160);
      const contextSummary =
        typeof req.body?.contextSummary === 'string'
          ? req.body.contextSummary.trim().slice(0, 18000)
          : '';
      const rawFocus = Array.isArray(req.body?.focusTopics) ? req.body.focusTopics : [];
      const focusTopics = rawFocus
        .slice(0, 6)
        .map((t: unknown) => clampString(t, 80))
        .filter(Boolean);
      const rawExisting = Array.isArray(req.body?.existingQuestions)
        ? req.body.existingQuestions
        : [];
      const existingQuestions = rawExisting
        .slice(0, 30)
        .map((q: unknown) => clampString(q, 200))
        .filter(Boolean);
      const count = clampNumber(req.body?.count, 1, 5, 5);

      if (!courseTitle && !contextSummary) {
        return res.status(400).json({
          error:
            language === 'th'
              ? 'กรุณาระบุชื่อรายวิชาหรือเนื้อหาสำหรับออกข้อสอบเพิ่มเติม'
              : 'Course title or study context is required to generate quiz questions.',
          code: 'NO_INPUT',
        });
      }

      const ai = createGeminiClient();
      const langInstruction =
        language === 'th'
          ? 'Write all questions, 4 options, and explanations in clear, natural Thai (preserve standard English technical terms where helpful).'
          : 'Write all questions, 4 options, and explanations in clear, concise academic English.';

      const systemInstruction = [
        `You are a university exam designer creating conceptual active-recall practice questions for "${courseTitle || 'University Course'}".`,
        'Return valid JSON matching the exact schema.',
        langInstruction,
        `Generate ${count} distinct multiple-choice questions, each with EXACTLY 4 options, 0-based correctIndex (0-3), and a concise explanation.`,
      ].join(' ');

      const promptParts = [
        `Course: ${courseTitle || 'University Course'}`,
        focusTopics.length > 0
          ? `Prioritize testing these weak/focus topics: ${focusTopics.join(', ')}`
          : 'Cover key concepts from the course context.',
        contextSummary ? `Course Study Context:\n${contextSummary}` : '',
        existingQuestions.length > 0
          ? `Do NOT repeat these existing questions:\n- ${existingQuestions.join('\n- ')}`
          : '',
      ].filter(Boolean);

      const schema = {
        type: 'object',
        properties: {
          quizzes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                },
                correctIndex: { type: 'integer' },
                explanation: { type: 'string' },
                topic: { type: 'string' },
              },
              required: ['question', 'options', 'correctIndex', 'explanation', 'topic'],
            },
          },
        },
        required: ['quizzes'],
      };

      const rawText = await runStructuredInteraction(
        ai,
        [{ type: 'text', text: promptParts.join('\n\n') }],
        systemInstruction,
        schema
      );
      const parsed = JSON.parse(rawText);

      const quizzes = (Array.isArray(parsed.quizzes) ? parsed.quizzes : [])
        .slice(0, count)
        .map((q: Record<string, unknown>, idx: number) => {
          const rawOpts = Array.isArray(q.options) ? q.options : [];
          const options = [0, 1, 2, 3].map((i) =>
            clampString(rawOpts[i], 200, `Option ${i + 1}`)
          );
          return {
            id: makeId('qz', idx),
            question: clampString(q.question, 320, 'Question'),
            options,
            correctIndex: clampNumber(q.correctIndex, 0, 3, 0),
            explanation: clampString(q.explanation, 420, ''),
            topic: clampString(q.topic, 80, focusTopics[0] || 'Review'),
          };
        });

      return res.json({ quizzes });
    } catch (err) {
      const norm = normalizeErrorResponse(err, language);
      return res.status(norm.status).json({ error: norm.message, code: norm.code });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnSpace server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
