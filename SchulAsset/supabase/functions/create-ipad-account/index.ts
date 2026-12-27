import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Words for the passwords on the access cards: short, easy to read aloud, no umlauts or ß (hard to type
// on some keyboards). 55 × 101 words × 9000 numbers = about 49 million combinations.
const ADJECTIVES = [
  'Blau', 'Rot', 'Gelb', 'Grau', 'Rosa', 'Lila', 'Bunt', 'Hell', 'Wild', 'Stark', 'Schnell',
  'Klug', 'Klein', 'Mutig', 'Froh', 'Warm', 'Laut', 'Still', 'Frisch', 'Sanft', 'Flink', 'Rund',
  'Glatt', 'Weich', 'Fest', 'Frei', 'Kurz', 'Lang', 'Leicht', 'Leise', 'Lustig', 'Munter',
  'Ruhig', 'Sonnig', 'Spitz', 'Stolz', 'Tapfer', 'Treu', 'Wach', 'Zart', 'Golden', 'Silbern',
  'Eckig', 'Eilig', 'Heiter', 'Hoch', 'Offen', 'Sicher', 'Schlau', 'Tief', 'Trocken', 'Windig',
  'Wolkig', 'Lieb', 'Nett',
]
const NOUNS = [
  'Hund', 'Katze', 'Vogel', 'Baum', 'Berg', 'Mond', 'Stern', 'Wind', 'Wald', 'Wolf', 'Fuchs',
  'Adler', 'Tiger', 'Igel', 'Lachs', 'Regen', 'Blitz', 'Apfel', 'Birne', 'Kirsche', 'Banane',
  'Zitrone', 'Melone', 'Traube', 'Tomate', 'Karotte', 'Brot', 'Keks', 'Honig', 'Boot', 'Schiff',
  'Segel', 'Anker', 'Insel', 'Strand', 'Welle', 'Fluss', 'Wiese', 'Blume', 'Rose', 'Tulpe',
  'Blatt', 'Zweig', 'Wurzel', 'Kastanie', 'Eiche', 'Ahorn', 'Tanne', 'Garten', 'Zaun', 'Haus',
  'Turm', 'Burg', 'Fenster', 'Lampe', 'Kerze', 'Tisch', 'Stuhl', 'Teppich', 'Kissen', 'Tasse',
  'Gabel', 'Koffer', 'Rucksack', 'Ball', 'Drachen', 'Kreisel', 'Trommel', 'Geige', 'Harfe',
  'Gitarre', 'Wolke', 'Sonne', 'Nebel', 'Sommer', 'Winter', 'Herbst', 'Komet', 'Planet',
  'Rakete', 'Panda', 'Zebra', 'Giraffe', 'Elefant', 'Delfin', 'Robbe', 'Otter', 'Biber', 'Eule',
  'Falke', 'Storch', 'Schwan', 'Ente', 'Amsel', 'Biene', 'Hummel', 'Frosch', 'Kamel', 'Pinguin',
  'Koala', 'Pony',
]

// A random whole number from 0 to n-1 from the secure generator. Values above the largest multiple
// of n are skipped, so that every number is equally likely.
function randomBelow(n: number): number {
  const limit = 2 ** 32 - (2 ** 32 % n)
  const value = new Uint32Array(1)
  do { crypto.getRandomValues(value) } while (value[0] >= limit)
  return value[0] % n
}

// For example Blau-Hund-4827.
function generatePassword(): string {
  const adj  = ADJECTIVES[randomBelow(ADJECTIVES.length)]
  const noun = NOUNS[randomBelow(NOUNS.length)]
  return `${adj}-${noun}-${1000 + randomBelow(9000)}`
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// JSON response that always carries CORS headers, so the browser can read
// error messages too (without them, errors show up as an opaque CORS failure).
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

const PAGE_SIZE = 1000

// True if createUser failed because the email is already registered.
// Checks the error code/status first; the message is only a fallback.
function isEmailExistsError(err: { code?: string; status?: number; message?: string } | null): boolean {
  if (!err) return false
  return err.code === 'email_exists'
    || err.status === 422
    || /already/i.test(err.message ?? '')
}

// Finds a user's id by email by paging through all users, one page at a time.
// No fixed upper limit on the number of accounts (the old code only looked at
// the first 1000). Stops as soon as the email is found or a page comes back empty
// (not "page not full", so a server-side cap on the page size cannot cut it short).
// deno-lint-ignore no-explicit-any
async function findUserIdByEmail(adminClient: any, email: string): Promise<string | null> {
  for (let page = 1; ; page++) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: PAGE_SIZE })
    if (error) throw new Error('Could not list users: ' + error.message)
    const users = data?.users ?? []
    const match = users.find((u: { email?: string }) => u.email?.toLowerCase() === email.toLowerCase())
    if (match) return match.id
    if (users.length === 0) return null
  }
}

// Reads a key that Supabase provides to every function: a JSON object with the keys by name, the first
// one is called "default" (Settings → API Keys). The old keys `anon` / `service_role` end in 2027 and are
// not used any more. The message names only the variable, never the value.
function readKey(variable: string): string {
  let key
  try { key = JSON.parse(Deno.env.get(variable) ?? '')?.default } catch { /* reported below */ }
  if (!key) throw new Error(`Key "default" is missing in ${variable}`)
  return key
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  try {
    const supabaseUrl    = Deno.env.get('SUPABASE_URL')!
    const secretKey      = readKey('SUPABASE_SECRET_KEYS')        // full rights: only on the server
    const publishableKey = readKey('SUPABASE_PUBLISHABLE_KEYS')
    const authHeader     = req.headers.get('Authorization')

    if (!authHeader) {
      return json({ error: 'Missing authorization' }, 401)
    }

    // Verify the caller is an authenticated admin.
    const callerClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userError } = await callerClient.auth.getUser()
    if (userError || !user) {
      return json({ error: 'Unauthorized' }, 401)
    }
    const { data: roleRow } = await callerClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()
    if (!roleRow || roleRow.role !== 'admin') {
      return json({ error: 'Forbidden' }, 403)
    }
    // A locked (banned) admin may still hold a valid token for a while: refuse them here.
    if (user.banned_until && new Date(user.banned_until).getTime() > Date.now()) {
      return json({ error: 'Forbidden' }, 403)
    }
    // The caller's school. Empty if an admin has entered only the password, not the code from the
    // app (my_school() in schema.sql). This function bypasses the access rules, so it asks here.
    const { data: school, error: schoolError } = await callerClient.rpc('my_school')
    if (schoolError || !school) {
      return json({ error: 'Forbidden: second sign-in step required' }, 403)
    }

    // Parse request.
    const { serial_number } = await req.json()
    if (!serial_number) {
      return json({ error: 'Missing serial_number' }, 400)
    }

    // Only for an iPad of the caller's school. This function bypasses the access rules, so without
    // this check an admin could set the password of another school's family. lookup_ipad runs with
    // the caller's own token and finds only iPads of the own school.
    const { data: ipad, error: lookupError } = await callerClient
      .rpc('lookup_ipad', { p_serial: String(serial_number) })
    if (lookupError) {
      return json({ error: 'iPad could not be checked: ' + lookupError.message }, 500)
    }
    if (!ipad) {
      return json({ error: 'iPad not found' }, 404)
    }

    const email    = `${String(ipad.serial_number).toUpperCase()}@schulasset.local`
    const password = generatePassword()

    const adminClient = createClient(supabaseUrl, secretKey)

    // Create the auth account for this iPad. This is the common case (first
    // assignment) and needs no user listing at all.
    let userId: string

    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (newUser?.user && !createError) {
      userId = newUser.user.id
    } else if (isEmailExistsError(createError)) {
      // The account already exists (reassignment / password reset): find it and
      // set the new password. Paged search, so it works for any number of accounts.
      const existingId = await findUserIdByEmail(adminClient, email)
      if (!existingId) {
        return json({ error: 'Account exists but could not be found' }, 500)
      }
      const { error: updateError } = await adminClient.auth.admin.updateUserById(existingId, { password })
      if (updateError) {
        return json({ error: 'Failed to reset password: ' + updateError.message }, 500)
      }
      userId = existingId
    } else {
      return json({ error: createError?.message ?? 'Failed to create user' }, 500)
    }

    // Always upsert user_roles — whether the account is new or existing.
    // The database enters the school of the iPad (trigger school_fill in schema.sql).
    const { error: roleError } = await adminClient
      .from('user_roles')
      .upsert({ user_id: userId, role: 'student' }, { onConflict: 'user_id' })

    if (roleError) {
      return json({ error: 'Failed to set user role: ' + roleError.message }, 500)
    }

    return json({ password })
  } catch (err) {
    return json({ error: err.message }, 500)
  }
})
