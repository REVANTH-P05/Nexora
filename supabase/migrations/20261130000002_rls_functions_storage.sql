-- SmartLife RLS Policies, Triggers, RPC Functions & Storage Policies

-- 1. Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_habits_updated_at ON public.habits;
CREATE TRIGGER trg_habits_updated_at BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_goals_updated_at ON public.goals;
CREATE TRIGGER trg_goals_updated_at BEFORE UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Enable RLS on all user-owned tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users select own profile" ON public.profiles;
CREATE POLICY "Users select own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users delete own profile" ON public.profiles;
CREATE POLICY "Users delete own profile" ON public.profiles FOR DELETE USING (auth.uid() = id);

-- Helper macro pattern for user_id tables
DROP POLICY IF EXISTS "Users manage own task_categories" ON public.task_categories;
CREATE POLICY "Users manage own task_categories" ON public.task_categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own habit_categories" ON public.habit_categories;
CREATE POLICY "Users manage own habit_categories" ON public.habit_categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own goal_categories" ON public.goal_categories;
CREATE POLICY "Users manage own goal_categories" ON public.goal_categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own tasks" ON public.tasks;
CREATE POLICY "Users manage own tasks" ON public.tasks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own habits" ON public.habits;
CREATE POLICY "Users manage own habits" ON public.habits FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own habit_completions" ON public.habit_completions;
CREATE POLICY "Users manage own habit_completions" ON public.habit_completions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own goals" ON public.goals;
CREATE POLICY "Users manage own goals" ON public.goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own activity_logs" ON public.activity_logs;
CREATE POLICY "Users manage own activity_logs" ON public.activity_logs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users manage own user_settings" ON public.user_settings;
CREATE POLICY "Users manage own user_settings" ON public.user_settings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- XP Transactions & User Badges: read-only for client; writes via trusted RPC only
DROP POLICY IF EXISTS "Users select own xp_transactions" ON public.xp_transactions;
CREATE POLICY "Users select own xp_transactions" ON public.xp_transactions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users select own user_badges" ON public.user_badges;
CREATE POLICY "Users select own user_badges" ON public.user_badges FOR SELECT USING (auth.uid() = user_id);

-- 3. New User Initialization Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username text;
BEGIN
  v_username := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''),
    split_part(NEW.email, '@', 1),
    'SmartLife User'
  );

  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, left(v_username, 50))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Trusted RPC: Award XP & Check Badges (prevents client-supplied arbitrary XP)
CREATE OR REPLACE FUNCTION public.award_xp_and_check_badges(
  p_event_type text,
  p_entity_id uuid,
  p_event_date date DEFAULT CURRENT_DATE
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_xp integer := 0;
  v_inserted_id uuid;
  v_new_total integer := 0;
  v_tasks_done integer := 0;
  v_habits_done integer := 0;
  v_goals_done integer := 0;
  v_unlocked text[] := '{}';
  v_badge text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Validate ownership and determine trusted XP value
  IF p_event_type = 'task_completed' THEN
    IF NOT EXISTS (SELECT 1 FROM public.tasks WHERE id = p_entity_id AND user_id = v_uid AND status = 'Completed') THEN
      RETURN jsonb_build_object('xp_awarded', 0, 'new_xp_total', 0, 'newly_unlocked_badges', '[]'::jsonb);
    END IF;
    v_xp := 15;
  ELSIF p_event_type = 'habit_completed' THEN
    IF NOT EXISTS (SELECT 1 FROM public.habits WHERE id = p_entity_id AND user_id = v_uid) THEN
      RETURN jsonb_build_object('xp_awarded', 0, 'new_xp_total', 0, 'newly_unlocked_badges', '[]'::jsonb);
    END IF;
    v_xp := 10;
  ELSIF p_event_type = 'goal_completed' THEN
    IF NOT EXISTS (SELECT 1 FROM public.goals WHERE id = p_entity_id AND user_id = v_uid AND status = 'Completed') THEN
      RETURN jsonb_build_object('xp_awarded', 0, 'new_xp_total', 0, 'newly_unlocked_badges', '[]'::jsonb);
    END IF;
    v_xp := 50;
  ELSE
    RAISE EXCEPTION 'Invalid event type: %', p_event_type;
  END IF;

  INSERT INTO public.xp_transactions (user_id, event_type, entity_id, event_date, xp_amount)
  VALUES (v_uid, p_event_type, p_entity_id, p_event_date, v_xp)
  ON CONFLICT (user_id, event_type, entity_id, event_date) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NOT NULL THEN
    UPDATE public.profiles
    SET xp_total = xp_total + v_xp
    WHERE id = v_uid
    RETURNING xp_total INTO v_new_total;

    INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, metadata)
    VALUES (
      v_uid,
      p_event_type,
      CASE
        WHEN p_event_type = 'task_completed' THEN 'task'
        WHEN p_event_type = 'habit_completed' THEN 'habit'
        ELSE 'goal'
      END,
      p_entity_id,
      jsonb_build_object('xp', v_xp, 'event_date', p_event_date)
    );
  ELSE
    v_xp := 0;
    SELECT xp_total INTO v_new_total FROM public.profiles WHERE id = v_uid;
  END IF;

  -- Evaluate badge unlock rules
  SELECT count(*) INTO v_tasks_done FROM public.tasks WHERE user_id = v_uid AND status = 'Completed';
  SELECT count(*) INTO v_habits_done FROM public.habit_completions WHERE user_id = v_uid;
  SELECT count(*) INTO v_goals_done FROM public.goals WHERE user_id = v_uid AND status = 'Completed';

  FOREACH v_badge IN ARRAY ARRAY[
    CASE WHEN v_tasks_done >= 1 THEN 'first_task' END,
    CASE WHEN v_tasks_done >= 10 THEN 'task_crusher_10' END,
    CASE WHEN v_habits_done >= 3 THEN 'habit_starter_3' END,
    CASE WHEN v_habits_done >= 21 THEN 'habit_master_21' END,
    CASE WHEN v_goals_done >= 1 THEN 'goal_getter_1' END,
    CASE WHEN v_new_total >= 100 THEN 'century_xp_100' END,
    CASE WHEN v_new_total >= 500 THEN 'trailblazer_xp_500' END
  ]
  LOOP
    IF v_badge IS NOT NULL THEN
      INSERT INTO public.user_badges (user_id, badge_key)
      VALUES (v_uid, v_badge)
      ON CONFLICT (user_id, badge_key) DO NOTHING;
      IF FOUND THEN
        v_unlocked := array_append(v_unlocked, v_badge);
        INSERT INTO public.activity_logs (user_id, action, entity_type, metadata)
        VALUES (v_uid, 'badge_unlocked', 'badge', jsonb_build_object('badge_key', v_badge));
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'xp_awarded', v_xp,
    'new_xp_total', COALESCE(v_new_total, 0),
    'newly_unlocked_badges', to_jsonb(v_unlocked)
  );
END;
$$;

-- 5. Account Deletion RPC (deletes auth.users row; cascades to all user tables)
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

-- 6. Storage Bucket & Policies for Profile Avatars
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Avatar public read" ON storage.objects;
CREATE POLICY "Avatar public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
CREATE POLICY "Users upload own avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;
CREATE POLICY "Users update own avatar" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users delete own avatar" ON storage.objects;
CREATE POLICY "Users delete own avatar" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
