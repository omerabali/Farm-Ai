-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES (Users)
create table if not exists public.profiles (
    id uuid references auth.users(id) on delete cascade primary key,
    email text,
    full_name text,
    farm_name text,
    phone text,
    notification_preferences jsonb,
    whatsapp_notifications_enabled boolean default false,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone" on public.profiles for select using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- Trigger for new users
create or replace function public.handle_new_user() 
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger if exists to avoid error on replay
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- 2. ANIMALS
create table if not exists public.animals (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    ear_tag text not null,
    name text,
    type text not null, -- inek, koyun, etc.
    breed text,
    birth_date date,
    gender text not null, -- dişi, erkek
    image_url text, 
    profile_image_url text,
    status text default 'active', -- active, sold, deceased
    notes text,
    mother_ear_tag text,
    father_ear_tag text,
    
    -- Sales info
    sold_date date,
    sold_price numeric,
    sold_to text,
    
    -- Death info
    death_date date,
    death_reason text,

    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.animals enable row level security;

drop policy if exists "Users can view their own animals" on animals;
create policy "Users can view their own animals" on animals for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own animals" on animals;
create policy "Users can insert their own animals" on animals for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own animals" on animals;
create policy "Users can update their own animals" on animals for update using (auth.uid() = user_id);

drop policy if exists "Users can delete their own animals" on animals;
create policy "Users can delete their own animals" on animals for delete using (auth.uid() = user_id);


-- 3. ANIMAL PHOTOS (Gallery)
create table if not exists public.animal_photos (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    animal_id uuid references public.animals(id) on delete cascade not null,
    image_url text not null,
    caption text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.animal_photos enable row level security;

drop policy if exists "Users can manage their animal photos" on animal_photos;
create policy "Users can manage their animal photos" on animal_photos for all using (auth.uid() = user_id);


-- 4. VACCINATIONS
create table if not exists public.vaccinations (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    animal_id uuid references public.animals(id) on delete cascade not null,
    name text not null,
    date date not null,
    next_date date,
    completed boolean default false,
    notes text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.vaccinations enable row level security;

drop policy if exists "Users can manage their vaccinations" on vaccinations;
create policy "Users can manage their vaccinations" on vaccinations for all using (auth.uid() = user_id);


-- 5. INSEMINATIONS (Tohumlama)
create table if not exists public.inseminations (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    animal_id uuid references public.animals(id) on delete cascade not null,
    date date not null,
    type text not null, -- natural, artificial
    expected_birth_date date not null,
    actual_birth_date date,
    is_pregnant boolean default true,
    notes text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.inseminations enable row level security;

drop policy if exists "Users can manage their inseminations" on inseminations;
create policy "Users can manage their inseminations" on inseminations for all using (auth.uid() = user_id);


-- 6. PREGNANCY REMINDERS
create table if not exists public.pregnancy_reminders (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    insemination_id uuid references public.inseminations(id) on delete cascade not null,
    reminder_date date not null,
    reminder_type text not null, -- dry_period, birth_check, etc.
    is_sent boolean default false,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.pregnancy_reminders enable row level security;

drop policy if exists "Users can manage their pregnancy reminders" on pregnancy_reminders;
create policy "Users can manage their pregnancy reminders" on pregnancy_reminders for all using (auth.uid() = user_id);


-- 7. TRANSACTIONS (Gelir/Gider)
create table if not exists public.transactions (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    type text not null, -- income, expense
    category text not null, -- feed, vet, milk_sale, animal_sale
    amount numeric(10,2) not null,
    date date not null,
    description text,
    animal_id uuid references public.animals(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.transactions enable row level security;

drop policy if exists "Users can manage their transactions" on transactions;
create policy "Users can manage their transactions" on transactions for all using (auth.uid() = user_id);


-- 8. MILK RECORDS (Süt Takibi)
create table if not exists public.milk_records (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    animal_id uuid references public.animals(id) on delete cascade not null,
    date date not null,
    amount numeric(5,2) not null check (amount >= 0),
    protein_rate numeric(4,2),
    fat_rate numeric(4,2),
    notes text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.milk_records enable row level security;

drop policy if exists "Users can manage their milk records" on milk_records;
create policy "Users can manage their milk records" on milk_records for all using (auth.uid() = user_id);


-- 9. HEALTH RECORDS (Sağlık Geçmişi)
create table if not exists public.health_records (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    animal_id uuid references public.animals(id) on delete cascade not null,
    date date not null,
    type text not null, -- muayene, tedavi, ameliyat, diger
    description text not null,
    diagnosis text,
    treatment_notes text,
    cost numeric(10,2) default 0,
    veterinarian_name text,
    next_checkup_date date,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.health_records enable row level security;

drop policy if exists "Users can manage their health records" on health_records;
create policy "Users can manage their health records" on health_records for all using (auth.uid() = user_id);


-- 10. NOTIFICATION LOGS
create table if not exists public.notification_logs (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade not null,
    notification_type text not null,
    message text not null,
    phone_number text,
    status text,
    sent_at timestamp with time zone,
    error_message text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.notification_logs enable row level security;

drop policy if exists "Users can manage their notification logs" on notification_logs;
create policy "Users can manage their notification logs" on notification_logs for all using (auth.uid() = user_id);
