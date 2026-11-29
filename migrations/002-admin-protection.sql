CREATE FUNCTION academy.has_other_admin(excluded_id text)
RETURNS boolean LANGUAGE sql VOLATILE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM academy.users
    WHERE id <> excluded_id AND role = 'admin' AND auth_subject IS NOT NULL
    LIMIT 1 FOR SHARE
  );
$$;

CREATE FUNCTION academy.protect_admin_changes()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_LEVEL = 'STATEMENT' THEN
    -- Use the same lock order as the role and permission service.
    PERFORM pg_advisory_xact_lock(48003);
    RETURN NULL;
  END IF;

  IF NOT academy.has_other_admin(OLD.id) THEN
    RAISE EXCEPTION 'El piloto necesita al menos otro administrador vinculado.'
      USING ERRCODE = '23514', CONSTRAINT = 'academy_keep_linked_admin';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER academy_admin_changes_lock
BEFORE UPDATE OF role OR DELETE ON academy.users
FOR EACH STATEMENT EXECUTE FUNCTION academy.protect_admin_changes();

CREATE TRIGGER academy_keep_linked_admin
BEFORE UPDATE OF role OR DELETE ON academy.users
FOR EACH ROW WHEN (OLD.role = 'admin') EXECUTE FUNCTION academy.protect_admin_changes();
