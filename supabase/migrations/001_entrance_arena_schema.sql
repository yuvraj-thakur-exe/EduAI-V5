-- Entrance Arena PostgreSQL Schema for Supabase (`public` schema)
-- Follows strict RLS policies & explicit grants for Supabase Data API (`anon` & `authenticated`).

-- 1. Questions Repository
CREATE TABLE IF NOT EXISTS public.questions (
  id TEXT PRIMARY KEY,
  exam TEXT NOT NULL DEFAULT 'GATE_CS',
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT,
  type TEXT NOT NULL DEFAULT 'single',
  difficulty TEXT NOT NULL DEFAULT 'Medium',
  text TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  correct_options JSONB,
  tolerance DOUBLE PRECISION DEFAULT 0.05,
  marks DOUBLE PRECISION NOT NULL DEFAULT 4,
  negative_marks DOUBLE PRECISION NOT NULL DEFAULT 1,
  solution TEXT NOT NULL DEFAULT '',
  hints JSONB DEFAULT '[]'::jsonb,
  year INT,
  tags JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Mock Exams Catalog
CREATE TABLE IF NOT EXISTS public.mock_exams (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 180,
  total_marks INT NOT NULL DEFAULT 100,
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Student Test Attempts
CREATE TABLE IF NOT EXISTS public.test_attempts (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT 'Aspirant',
  exam_id TEXT NOT NULL,
  exam_title TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  total_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  maximum_marks DOUBLE PRECISION NOT NULL DEFAULT 100,
  accuracy DOUBLE PRECISION NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  unattempted_count INT NOT NULL DEFAULT 0,
  total_time_sec INT NOT NULL DEFAULT 0,
  subject_breakdown JSONB DEFAULT '{}'::jsonb,
  confidence_breakdown JSONB DEFAULT '{}'::jsonb,
  responses JSONB DEFAULT '[]'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Mistake Notebook (Leitner 3-Box Spaced Repetition)
CREATE TABLE IF NOT EXISTS public.mistake_notebook (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  exam_title TEXT,
  question_text TEXT NOT NULL,
  options JSONB DEFAULT '[]'::jsonb,
  solution TEXT,
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT,
  error_category TEXT NOT NULL DEFAULT 'Conceptual Gap',
  user_answer JSONB,
  correct_answer JSONB,
  personal_notes TEXT DEFAULT '',
  box_stage INT NOT NULL DEFAULT 1 CHECK (box_stage BETWEEN 1 AND 3),
  next_review_date TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day'),
  revision_count INT NOT NULL DEFAULT 0,
  is_mastered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Syllabus & Weightage Progress
CREATE TABLE IF NOT EXISTS public.syllabus_progress (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  target_exam TEXT NOT NULL DEFAULT 'GATE CS',
  target_date DATE NOT NULL DEFAULT (CURRENT_DATE + 90),
  topics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  text TEXT NOT NULL,
  options JSONB DEFAULT '[]'::jsonb,
  correct_answer JSONB DEFAULT '0'::jsonb,
  solution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast filtering & leaderboard queries
CREATE INDEX IF NOT EXISTS idx_questions_exam_subject ON public.questions (exam, subject);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON public.test_attempts (student_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_user_id ON public.test_attempts (user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_mistakes_student_due ON public.mistake_notebook (student_id, is_mastered, next_review_date);
CREATE INDEX IF NOT EXISTS idx_mistakes_user_id ON public.mistake_notebook (user_id);

-- Public Leaderboard View (uses security_invoker = true so Postgres RLS applies properly)
CREATE OR REPLACE VIEW public.leaderboard_summary
WITH (security_invoker = true) AS
SELECT
  exam_id,
  student_id,
  MAX(student_name) AS student_name,
  MAX(total_score) AS best_score,
  MAX(accuracy) AS best_accuracy,
  COUNT(*) AS attempts_count
FROM public.test_attempts
GROUP BY exam_id, student_id;

-- Enable Row Level Security on ALL tables
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_notebook ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

-- Grants for Data API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.questions, public.mock_exams TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_attempts, public.mistake_notebook, public.syllabus_progress, public.bookmarks TO authenticated;
GRANT SELECT ON public.leaderboard_summary TO authenticated;

-- RLS Policies
DROP POLICY IF EXISTS "Public read active questions" ON public.questions;
CREATE POLICY "Public read active questions"
  ON public.questions FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "Public read mock exams" ON public.mock_exams;
CREATE POLICY "Public read mock exams"
  ON public.mock_exams FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

-- Authenticated (including anonymous auth sessions) own their test attempts, mistakes, syllabus, bookmarks
DROP POLICY IF EXISTS "Users read own attempts" ON public.test_attempts;
CREATE POLICY "Users read own attempts"
  ON public.test_attempts FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users insert own attempts" ON public.test_attempts;
CREATE POLICY "Users insert own attempts"
  ON public.test_attempts FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own mistakes SELECT" ON public.mistake_notebook;
CREATE POLICY "Users manage own mistakes SELECT"
  ON public.mistake_notebook FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own mistakes INSERT" ON public.mistake_notebook;
CREATE POLICY "Users manage own mistakes INSERT"
  ON public.mistake_notebook FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own mistakes UPDATE" ON public.mistake_notebook;
CREATE POLICY "Users manage own mistakes UPDATE"
  ON public.mistake_notebook FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own mistakes DELETE" ON public.mistake_notebook;
CREATE POLICY "Users manage own mistakes DELETE"
  ON public.mistake_notebook FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own syllabus SELECT" ON public.syllabus_progress;
CREATE POLICY "Users manage own syllabus SELECT"
  ON public.syllabus_progress FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own syllabus INSERT" ON public.syllabus_progress;
CREATE POLICY "Users manage own syllabus INSERT"
  ON public.syllabus_progress FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own syllabus UPDATE" ON public.syllabus_progress;
CREATE POLICY "Users manage own syllabus UPDATE"
  ON public.syllabus_progress FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own bookmarks SELECT" ON public.bookmarks;
CREATE POLICY "Users manage own bookmarks SELECT"
  ON public.bookmarks FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own bookmarks INSERT" ON public.bookmarks;
CREATE POLICY "Users manage own bookmarks INSERT"
  ON public.bookmarks FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own bookmarks DELETE" ON public.bookmarks;
CREATE POLICY "Users manage own bookmarks DELETE"
  ON public.bookmarks FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);
