
-- 1. DELETE EXISTING DATA (Optional - uncomment if you want a fresh start)
-- DELETE FROM public.notification_logs;
-- DELETE FROM public.health_records;
-- DELETE FROM public.milk_records;
-- DELETE FROM public.transactions;
-- DELETE FROM public.pregnancy_reminders;
-- DELETE FROM public.inseminations;
-- DELETE FROM public.vaccinations;
-- DELETE FROM public.animal_photos;
-- DELETE FROM public.animals;

-- 2. INSERT ANIMALS
-- Targeted User: 'ahmet@gmail.com' (ID: 0c562129-f169-4cf8-a42e-126bef3c63a1)
WITH target_user AS (
  SELECT id as uid 
  FROM auth.users 
  WHERE id = '0c562129-f169-4cf8-a42e-126bef3c63a1'::uuid 
  OR email = 'ahmet@gmail.com'
  LIMIT 1
),

-- Insert Animals
inserted_animals AS (
  INSERT INTO public.animals (user_id, ear_tag, name, type, breed, birth_date, gender, status, notes, sold_price, sold_date, sold_to, death_date, death_reason)
  SELECT 
    uid, 
    'TR-2024-' || i::text, 
    CASE (i % 5) 
      WHEN 0 THEN 'Sarıkız' 
      WHEN 1 THEN 'Benekli' 
      WHEN 2 THEN 'Karakız' 
      WHEN 3 THEN 'Pamuk' 
      ELSE 'Yıldız' 
    END,
    CASE (i % 4)
      WHEN 0 THEN 'inek'
      WHEN 1 THEN 'koyun'
      WHEN 2 THEN 'keçi'
      ELSE 'manda'
    END,
    CASE (i % 4)
        WHEN 0 THEN 'Holstein'
        WHEN 1 THEN 'Merinos'
        WHEN 2 THEN 'Kıl Keçisi'
        ELSE 'Anadolu Mandası'
    END,
    (NOW() - (i * INTERVAL '3 month'))::date,
    CASE (i % 3)
      WHEN 0 THEN 'erkek'
      ELSE 'dişi'
    END,
    CASE 
      WHEN i > 15 THEN 'satıldı'
      WHEN i = 15 THEN 'öldü'
      ELSE 'active'
    END,
    'Örnek veri açıklaması',
    CASE WHEN i > 15 THEN (i * 1000) ELSE NULL END, -- sold price
    CASE WHEN i > 15 THEN (NOW() - INTERVAL '1 month')::date ELSE NULL END, -- sold date
    CASE WHEN i > 15 THEN 'Ahmet Kasap' ELSE NULL END, -- sold to
    CASE WHEN i = 15 THEN (NOW() - INTERVAL '2 month')::date ELSE NULL END, -- death date
    CASE WHEN i = 15 THEN 'Solunum yetmezliği' ELSE NULL END -- death reason
  FROM target_user, generate_series(1, 20) AS i
  WHERE uid IS NOT NULL
  RETURNING id, user_id, ear_tag, type, gender, birth_date, status
),

-- Insert Vaccinations (Only for active animals)
inserted_vaccinations AS (
  INSERT INTO public.vaccinations (user_id, animal_id, name, date, next_date, completed, notes)
  SELECT 
    ia.user_id,
    ia.id,
    v.name,
    (NOW() - (random() * 30 + 1)::int * INTERVAL '1 day')::date, -- Past date
    (NOW() + (random() * 60 + 1)::int * INTERVAL '1 day')::date, -- Future date
    true,
    'Rutin aşı yapıldı'
  FROM inserted_animals ia
  CROSS JOIN (
    VALUES ('Şap'), ('Brucella'), ('Çiçek')
  ) AS v(name)
  WHERE ia.status = 'active'
  RETURNING id
),

-- Insert Inseminations (Only for female active animals usually, simplify to some randoms)
inserted_inseminations AS (
  INSERT INTO public.inseminations (user_id, animal_id, date, type, expected_birth_date, is_pregnant, notes)
  SELECT 
    ia.user_id,
    ia.id,
    (NOW() - (random() * 100)::int * INTERVAL '1 day')::date,
    'artificial',
    (NOW() + (random() * 100 + 30)::int * INTERVAL '1 day')::date,
    (random() > 0.5), -- 50% pregnant
    'Suni tohumlama'
  FROM inserted_animals ia
  WHERE ia.gender = 'dişi' AND ia.status = 'active'
  LIMIT 10
  RETURNING id, expected_birth_date, is_pregnant, user_id
),

-- Insert Pregnancy Reminders for pregnant ones
inserted_reminders AS (
  INSERT INTO public.pregnancy_reminders (user_id, insemination_id, reminder_date, reminder_type, is_sent)
  SELECT
    ins.user_id,
    ins.id,
    (ins.expected_birth_date - INTERVAL '2 month')::date,
    'dry_period',
    false
  FROM inserted_inseminations ins
  WHERE ins.is_pregnant = true
),

-- Insert Health Records
inserted_health AS (
  INSERT INTO public.health_records (user_id, animal_id, date, type, description, diagnosis, treatment_notes, cost, veterinarian_name)
  SELECT 
    ia.user_id,
    ia.id,
    (NOW() - (random() * 30)::int * INTERVAL '1 day')::date,
    CASE (floor(random()*4)::int)
      WHEN 0 THEN 'muayene'
      WHEN 1 THEN 'tedavi'
      WHEN 2 THEN 'ameliyat'
      ELSE 'diger'
    END,
    'Genel sağlık kontrolü',
    'Hafif enfeksiyon',
    'Antibiyotik tedavisi uygulandı',
    (random() * 500)::numeric(10,2),
    'Vet. Mehmet Yılmaz'
  FROM inserted_animals ia
  WHERE ia.status = 'active'
  LIMIT 15 -- Add some health records
),

-- Insert Milk Records (For female active animals)
inserted_milk AS (
  INSERT INTO public.milk_records (user_id, animal_id, date, amount, notes)
  SELECT 
    ia.user_id,
    ia.id,
    d.day::date,
    (random() * 20 + 5)::numeric(5,2), -- 5-25 Liters
    '{"morning": 10, "evening": 8, "quality": "iyi"}' -- Example JSON structure
  FROM inserted_animals ia
  CROSS JOIN LATERAL (
     SELECT generate_series(
       (NOW() - INTERVAL '30 days'), 
       NOW(), 
       INTERVAL '1 day'
     ) as day
  ) d
  WHERE ia.gender = 'dişi' AND ia.status = 'active' AND (ia.type = 'inek' OR ia.type = 'manda')
  RETURNING id, user_id, amount, date
),

-- Insert Transactions (Income/Expense)
inserted_transactions AS (
  -- Milk Sales (Income)
  INSERT INTO public.transactions (user_id, type, category, amount, description, date)
  SELECT 
    uid,
    'gelir',
    'sut',
    (random() * 5000 + 1000)::numeric(10,2),
    'Aylık Süt Satışı',
    (NOW() - (i * INTERVAL '1 month'))::date
  FROM target_user, generate_series(0, 5) i
  WHERE uid IS NOT NULL
  
  UNION ALL
  
  -- Feed Expense (Gider)
  SELECT 
    uid,
    'gider',
    'yem',
    (random() * 3000 + 500)::numeric(10,2),
    'Yem Alımı',
    (NOW() - (i * INTERVAL '1 month'))::date
  FROM target_user, generate_series(0, 5) i
  WHERE uid IS NOT NULL
  
  UNION ALL
  
  -- Vet Expense (Gider)
  SELECT 
    uid,
    'gider',
    'veteriner',
    (random() * 1000 + 200)::numeric(10,2),
    'Veteriner Masrafları',
    (NOW() - (i * INTERVAL '20 days'))::date
  FROM target_user, generate_series(0, 5) i
  WHERE uid IS NOT NULL
)

SELECT 
  CASE 
    WHEN (SELECT uid FROM target_user) IS NULL THEN 'ERROR: User ahmet@gmail.com NOT FOUND.'
    ELSE 'Seed data inserted successfully for user: ' || (SELECT uid FROM target_user)::text
  END as result;
