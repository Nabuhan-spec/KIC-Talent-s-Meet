ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS chest_number text;

CREATE UNIQUE INDEX IF NOT EXISTS members_chest_number_unique_idx
  ON public.members (lower(btrim(chest_number)))
  WHERE chest_number IS NOT NULL AND btrim(chest_number) <> '';

CREATE SEQUENCE IF NOT EXISTS public.chest_number_seq;

SELECT setval(
  'public.chest_number_seq',
  GREATEST(
    COALESCE(
      MAX(substring(chest_number FROM '^IQD-([0-9]+)$')::bigint),
      0
    ) + 1,
    (
      SELECT last_value + CASE WHEN is_called THEN 1 ELSE 0 END
      FROM public.chest_number_seq
    )
  ),
  false
)
FROM public.members
WHERE chest_number ~ '^IQD-[0-9]+$';

CREATE OR REPLACE FUNCTION public.assign_missing_chest_numbers()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  student_row record;
  next_number bigint;
  candidate text;
  assigned_count integer := 0;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only administrators can generate chest numbers'
      USING ERRCODE = '42501';
  END IF;

  FOR student_row IN
    SELECT id
    FROM public.members
    WHERE chest_number IS NULL OR btrim(chest_number) = ''
    ORDER BY id
    FOR UPDATE
  LOOP
    LOOP
      next_number := nextval('public.chest_number_seq'::regclass);
      candidate := 'IQD-' || CASE
        WHEN next_number < 1000000 THEN lpad(next_number::text, 6, '0')
        ELSE next_number::text
      END;

      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.members
        WHERE lower(btrim(chest_number)) = lower(candidate)
      );
    END LOOP;

    UPDATE public.members
    SET chest_number = candidate
    WHERE id = student_row.id;

    assigned_count := assigned_count + 1;
  END LOOP;

  RETURN assigned_count;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_missing_chest_numbers() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_missing_chest_numbers() TO authenticated;
