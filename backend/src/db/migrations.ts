export interface Migration {
  id: string;
  sql: string;
}

export const migrations: readonly Migration[] = [
  {
    id: "001_initial_schema",
    sql: `
      DO $$ BEGIN
        CREATE TYPE work_order_status AS ENUM (
          'planned', 'vehicle_received', 'inspecting', 'awaiting_approval',
          'in_progress', 'waiting_parts', 'ready_for_delivery', 'completed'
        );
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      DO $$ BEGIN
        CREATE TYPE quote_version_status AS ENUM ('draft', 'sent', 'approved', 'revision_requested', 'superseded');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      DO $$ BEGIN
        CREATE TYPE approval_decision AS ENUM ('undecided', 'approved', 'declined');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      DO $$ BEGIN
        CREATE TYPE membership_role AS ENUM ('owner', 'admin', 'service_advisor', 'technician');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      CREATE TABLE IF NOT EXISTS shops (
        id UUID PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        time_zone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
        currency CHAR(3) NOT NULL DEFAULT 'TRY' CHECK (currency ~ '^[A-Z]{3}$'),
        default_tax_rate_bps INTEGER NOT NULL DEFAULT 2000 CHECK (default_tax_rate_bps BETWEEN 0 AND 10000),
        default_labor_rate_minor BIGINT NOT NULL DEFAULT 0 CHECK (default_labor_rate_minor >= 0),
        invoice_prefix TEXT NOT NULL DEFAULT 'F-',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS app_users (
        id UUID PRIMARY KEY,
        external_subject TEXT NOT NULL UNIQUE,
        email TEXT,
        display_name TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS shop_memberships (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        role membership_role NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, user_id),
        UNIQUE (shop_id, id)
      );

      CREATE TABLE IF NOT EXISTS shop_counters (
        shop_id UUID PRIMARY KEY REFERENCES shops(id) ON DELETE CASCADE,
        next_work_order_number INTEGER NOT NULL DEFAULT 1000 CHECK (next_work_order_number > 0),
        next_invoice_number INTEGER NOT NULL DEFAULT 1 CHECK (next_invoice_number > 0),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS customers (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT,
        note TEXT,
        archived_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, slug)
      );

      CREATE TABLE IF NOT EXISTS vehicles (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        customer_id UUID NOT NULL,
        plate TEXT NOT NULL,
        normalized_plate TEXT NOT NULL,
        make TEXT NOT NULL,
        model TEXT NOT NULL,
        model_year INTEGER CHECK (model_year BETWEEN 1900 AND 2200),
        mileage_km INTEGER CHECK (mileage_km >= 0),
        vin_suffix TEXT,
        archived_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, customer_id) REFERENCES customers(shop_id, id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS appointments (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        customer_id UUID NOT NULL,
        vehicle_id UUID NOT NULL,
        assigned_membership_id UUID,
        starts_at TIMESTAMPTZ NOT NULL,
        ends_at TIMESTAMPTZ,
        reason TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'planned' CHECK (state IN ('planned', 'confirmed', 'arrived', 'cancelled', 'completed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, customer_id) REFERENCES customers(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, vehicle_id) REFERENCES vehicles(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, assigned_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE SET NULL (assigned_membership_id),
        CHECK (ends_at IS NULL OR ends_at > starts_at)
      );

      CREATE TABLE IF NOT EXISTS work_orders (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        number INTEGER NOT NULL,
        customer_id UUID NOT NULL,
        vehicle_id UUID NOT NULL,
        appointment_id UUID,
        assigned_membership_id UUID,
        complaint TEXT NOT NULL,
        intake_mileage_km INTEGER CHECK (intake_mileage_km >= 0),
        promised_at TIMESTAMPTZ,
        operational_status work_order_status NOT NULL DEFAULT 'planned',
        row_version INTEGER NOT NULL DEFAULT 1 CHECK (row_version > 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, number),
        FOREIGN KEY (shop_id, customer_id) REFERENCES customers(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, vehicle_id) REFERENCES vehicles(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, appointment_id) REFERENCES appointments(shop_id, id) ON DELETE SET NULL (appointment_id),
        FOREIGN KEY (shop_id, assigned_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE SET NULL (assigned_membership_id)
      );

      CREATE TABLE IF NOT EXISTS work_order_status_events (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        work_order_id UUID NOT NULL,
        from_status work_order_status,
        to_status work_order_status NOT NULL,
        actor_membership_id UUID,
        note TEXT,
        occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, work_order_id) REFERENCES work_orders(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, actor_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE SET NULL (actor_membership_id)
      );

      CREATE TABLE IF NOT EXISTS inspection_sessions (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        work_order_id UUID NOT NULL,
        technician_membership_id UUID NOT NULL,
        summary_note TEXT,
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, work_order_id) REFERENCES work_orders(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, technician_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS inspection_items (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        inspection_session_id UUID NOT NULL,
        title TEXT NOT NULL,
        detail TEXT,
        result TEXT NOT NULL DEFAULT 'normal' CHECK (result IN ('normal', 'attention', 'urgent')),
        note TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, inspection_session_id) REFERENCES inspection_sessions(shop_id, id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS quotes (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        work_order_id UUID NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, work_order_id),
        FOREIGN KEY (shop_id, work_order_id) REFERENCES work_orders(shop_id, id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS quote_versions (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        quote_id UUID NOT NULL,
        version_number INTEGER NOT NULL CHECK (version_number > 0),
        status quote_version_status NOT NULL DEFAULT 'draft',
        currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
        tax_rate_bps INTEGER NOT NULL CHECK (tax_rate_bps BETWEEN 0 AND 10000),
        labor_minor BIGINT NOT NULL DEFAULT 0 CHECK (labor_minor >= 0),
        parts_minor BIGINT NOT NULL DEFAULT 0 CHECK (parts_minor >= 0),
        subtotal_minor BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_minor >= 0),
        tax_minor BIGINT NOT NULL DEFAULT 0 CHECK (tax_minor >= 0),
        total_minor BIGINT NOT NULL DEFAULT 0 CHECK (total_minor >= 0),
        created_by_membership_id UUID NOT NULL,
        sent_at TIMESTAMPTZ,
        approved_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (quote_id, version_number),
        FOREIGN KEY (shop_id, quote_id) REFERENCES quotes(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, created_by_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS quote_line_items (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        quote_version_id UUID NOT NULL,
        item_group TEXT NOT NULL CHECK (item_group IN ('required', 'recommended', 'optional')),
        included BOOLEAN NOT NULL DEFAULT TRUE,
        title TEXT NOT NULL,
        description TEXT,
        labor_minor BIGINT NOT NULL DEFAULT 0 CHECK (labor_minor >= 0),
        parts_minor BIGINT NOT NULL DEFAULT 0 CHECK (parts_minor >= 0),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, quote_version_id) REFERENCES quote_versions(shop_id, id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS quote_approval_links (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        quote_version_id UUID NOT NULL,
        token_digest TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        viewed_at TIMESTAMPTZ,
        submitted_at TIMESTAMPTZ,
        outcome approval_decision NOT NULL DEFAULT 'undecided',
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, quote_version_id) REFERENCES quote_versions(shop_id, id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS quote_approval_decisions (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        approval_link_id UUID NOT NULL,
        quote_line_item_id UUID NOT NULL,
        decision approval_decision NOT NULL DEFAULT 'undecided',
        decided_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (approval_link_id, quote_line_item_id),
        FOREIGN KEY (shop_id, approval_link_id) REFERENCES quote_approval_links(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, quote_line_item_id) REFERENCES quote_line_items(shop_id, id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS invoices (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        number INTEGER NOT NULL,
        work_order_id UUID NOT NULL,
        customer_id UUID NOT NULL,
        approved_quote_version_id UUID,
        state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'issued', 'void')),
        currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
        labor_minor BIGINT NOT NULL DEFAULT 0 CHECK (labor_minor >= 0),
        parts_minor BIGINT NOT NULL DEFAULT 0 CHECK (parts_minor >= 0),
        subtotal_minor BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_minor >= 0),
        tax_minor BIGINT NOT NULL DEFAULT 0 CHECK (tax_minor >= 0),
        total_minor BIGINT NOT NULL DEFAULT 0 CHECK (total_minor >= 0),
        issued_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, number),
        FOREIGN KEY (shop_id, work_order_id) REFERENCES work_orders(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, customer_id) REFERENCES customers(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, approved_quote_version_id) REFERENCES quote_versions(shop_id, id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS invoice_line_items (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        invoice_id UUID NOT NULL,
        quote_line_item_id UUID,
        title TEXT NOT NULL,
        labor_minor BIGINT NOT NULL DEFAULT 0 CHECK (labor_minor >= 0),
        parts_minor BIGINT NOT NULL DEFAULT 0 CHECK (parts_minor >= 0),
        tax_rate_bps INTEGER NOT NULL CHECK (tax_rate_bps BETWEEN 0 AND 10000),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, invoice_id) REFERENCES invoices(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, quote_line_item_id) REFERENCES quote_line_items(shop_id, id) ON DELETE SET NULL (quote_line_item_id)
      );

      CREATE TABLE IF NOT EXISTS payments (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        invoice_id UUID NOT NULL,
        amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
        method TEXT NOT NULL CHECK (method IN ('cash', 'card', 'bank_transfer', 'other')),
        reference TEXT,
        paid_at TIMESTAMPTZ NOT NULL,
        recorded_by_membership_id UUID NOT NULL,
        idempotency_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, idempotency_key),
        FOREIGN KEY (shop_id, invoice_id) REFERENCES invoices(shop_id, id) ON DELETE RESTRICT,
        FOREIGN KEY (shop_id, recorded_by_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS activity_events (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        entity_type TEXT NOT NULL,
        entity_id UUID NOT NULL,
        event_type TEXT NOT NULL,
        actor_membership_id UUID,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        FOREIGN KEY (shop_id, actor_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE SET NULL (actor_membership_id)
      );

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        response_status INTEGER NOT NULL,
        response_body JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (shop_id, key)
      );

      CREATE INDEX IF NOT EXISTS vehicles_shop_plate_idx ON vehicles (shop_id, normalized_plate) WHERE archived_at IS NULL;
      CREATE INDEX IF NOT EXISTS appointments_shop_starts_at_idx ON appointments (shop_id, starts_at);
      CREATE INDEX IF NOT EXISTS work_orders_shop_status_promised_idx ON work_orders (shop_id, operational_status, promised_at);
      CREATE INDEX IF NOT EXISTS work_orders_shop_customer_created_idx ON work_orders (shop_id, customer_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS quote_versions_shop_quote_idx ON quote_versions (shop_id, quote_id, version_number DESC);
      CREATE INDEX IF NOT EXISTS quote_approval_links_version_expiry_idx ON quote_approval_links (shop_id, quote_version_id, expires_at DESC) WHERE revoked_at IS NULL;
      CREATE INDEX IF NOT EXISTS invoices_shop_state_idx ON invoices (shop_id, state, issued_at DESC);
      CREATE INDEX IF NOT EXISTS payments_invoice_paid_at_idx ON payments (invoice_id, paid_at DESC);
      CREATE INDEX IF NOT EXISTS activity_events_shop_entity_idx ON activity_events (shop_id, entity_type, entity_id, occurred_at DESC);
    `,
  },
  {
    id: "002_operational_foundations",
    sql: `
      CREATE TABLE IF NOT EXISTS media_assets (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        work_order_id UUID NOT NULL,
        inspection_session_id UUID,
        inspection_item_id UUID,
        storage_provider TEXT NOT NULL DEFAULT 'object_storage' CHECK (storage_provider IN ('object_storage', 'provider')),
        storage_key TEXT NOT NULL,
        original_filename TEXT NOT NULL,
        content_type TEXT NOT NULL,
        byte_size BIGINT NOT NULL CHECK (byte_size > 0 AND byte_size <= 25000000),
        checksum_sha256 TEXT,
        uploaded_by_membership_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        FOREIGN KEY (shop_id, work_order_id) REFERENCES work_orders(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, inspection_session_id) REFERENCES inspection_sessions(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, inspection_item_id) REFERENCES inspection_items(shop_id, id) ON DELETE CASCADE,
        FOREIGN KEY (shop_id, uploaded_by_membership_id) REFERENCES shop_memberships(shop_id, id) ON DELETE SET NULL,
        CHECK (inspection_item_id IS NULL OR inspection_session_id IS NOT NULL)
      );

      CREATE TABLE IF NOT EXISTS notification_outbox (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
        recipient TEXT NOT NULL,
        template_key TEXT NOT NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'cancelled')),
        attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        sent_at TIMESTAMPTZ,
        last_error TEXT,
        idempotency_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, idempotency_key)
      );

      CREATE TABLE IF NOT EXISTS e_document_records (
        id UUID PRIMARY KEY,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        invoice_id UUID NOT NULL,
        document_type TEXT NOT NULL CHECK (document_type IN ('e_invoice', 'e_archive')),
        provider TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'issued', 'failed', 'cancelled')),
        provider_document_id TEXT,
        request_payload JSONB,
        response_payload JSONB,
        failure_reason TEXT,
        issued_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (shop_id, id),
        UNIQUE (shop_id, invoice_id, document_type),
        FOREIGN KEY (shop_id, invoice_id) REFERENCES invoices(shop_id, id) ON DELETE RESTRICT
      );

      CREATE INDEX IF NOT EXISTS media_assets_shop_work_order_idx ON media_assets (shop_id, work_order_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS notification_outbox_due_idx ON notification_outbox (shop_id, status, available_at);
      CREATE INDEX IF NOT EXISTS e_document_records_shop_status_idx ON e_document_records (shop_id, status, created_at DESC);
    `,
  },
];
